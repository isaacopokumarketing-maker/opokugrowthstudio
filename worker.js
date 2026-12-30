

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Strict-Transport-Security": "max-age=31536000",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      ...extraHeaders
    }
  });
}
function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  if (year < 1 || month < 1 || month > 12) {
    return false;
  }

  const isLeapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31, 30, 31, 30,
    31, 31, 30, 31, 30, 31
  ];

  return day >= 1 && day <= daysInMonth[month - 1];
}
// Safely read JSON with a request body size limit
async function readJson(request, maxBytes = 16384) {
  try {
    const contentType = request.headers.get("Content-Type") || "";

if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
  return { success: false, status: 415 };
}
    const contentLength = Number(
      request.headers.get("Content-Length")
    );

    if (
      Number.isFinite(contentLength) &&
      contentLength > maxBytes
    ) {
      return { success: false, status: 413 };
    }

    if (!request.body) {
      return { success: false, status: 400 };
    }

    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { success: false, status: 413 };
      }

      chunks.push(value);
    }

    const body = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder("utf-8", {
      fatal: true
    }).decode(body);

    const data = JSON.parse(text);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      return { success: false, status: 400 };
    }

    return {
      success: true,
      data
    };

  } catch {
    return { success: false, status: 400 };
  }
}

function base64UrlEncode(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(value) {
  const normal = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = normal +
    "=".repeat((4 - normal.length % 4) % 4);

  const binary = atob(padded);

  return Uint8Array.from(
    binary,
    char => char.charCodeAt(0)
  );
}

function constantTimeEqual(a, b) {
  const first = new TextEncoder().encode(a);
  const second = new TextEncoder().encode(b);

  let difference = first.length ^ second.length;
  const length = Math.max(first.length, second.length);

  for (let i = 0; i < length; i++) {
    difference |=
      (first[i] || 0) ^ (second[i] || 0);
  }

  return difference === 0;
}

async function getSigningKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createSession(email, secret, db) {
  const sessionId = crypto.randomUUID();
  const expiresAt = Math.floor(Date.now() / 1000) + 8 * 60 * 60;

  const payload = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({
      email,
      sid: sessionId,
      exp: expiresAt
    }))
  );

  const key = await getSigningKey(secret);

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );

  await db.prepare(`
    INSERT INTO admin_sessions (
      session_id,
      email,
      expires_at
    )
    VALUES (?, ?, ?)
  `).bind(
    sessionId,
    email,
    expiresAt
  ).run();

  return payload + "." +
    base64UrlEncode(new Uint8Array(signature));
}
async function verifySession(request, secret, db) {
  try {
    if (!secret || !db) return null;

    const cookie = request.headers.get("Cookie") || "";
    const match = cookie.match(/(?:^|;\s*)ogs_session=([^;]+)/);

    if (!match) return null;

    const parts = match[1].split(".");
    if (parts.length !== 2) return null;

    const key = await getSigningKey(secret);

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(parts[1]),
      new TextEncoder().encode(parts[0])
    );

    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlDecode(parts[0]))
    );

    if (
      typeof payload.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
      typeof payload.sid !== "string" ||
      !Number.isInteger(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    const session = await db.prepare(`
      SELECT session_id
      FROM admin_sessions
      WHERE session_id = ?
        AND email = ?
        AND expires_at = ?
        AND revoked_at IS NULL
        AND expires_at > ?
    `).bind(
      payload.sid,
      payload.email,
      payload.exp,
      Math.floor(Date.now() / 1000)
    ).first();

    if (!session) return null;

    return payload;

  } catch {
    return null;
  }
}
function sessionCookie(value) {
  return "ogs_session=" + value +
    "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800";
}

function expiredCookie() {
  return "ogs_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");

  return origin === new URL(request.url).origin;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
// CSP violation reporting endpoint
if (url.pathname === "/api/csp-report") {
  if (request.method !== "POST") {
    return new Response(null, { status: 405 });
  }

  const contentType =
    request.headers.get("Content-Type") || "";

  if (!/^application\/(csp-report|reports\+json|json)(?:\s*;|$)/i.test(contentType)) {
    return new Response(null, { status: 415 });
  }

  try {
    const ip =
      request.headers.get("CF-Connecting-IP") || "unknown";

    const { success } = await env.ENQUIRY_LIMITER.limit({
      key: "csp-report:" + ip
    });

    if (!success) {
      return new Response(null, { status: 429 });
    }

    const contentLength = Number(
      request.headers.get("Content-Length")
    );

    if (
      Number.isFinite(contentLength) &&
      contentLength > 16384
    ) {
      return new Response(null, { status: 413 });
    }

    if (!request.body) {
      return new Response(null, { status: 400 });
    }

    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > 16384) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }

      chunks.push(value);
    }

    const body = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const report = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(body)
    );

    const reports = Array.isArray(report)
      ? report.slice(0, 20)
      : [report];

    for (const item of reports) {
      const data =
        item && typeof item === "object"
          ? item["csp-report"] || item.body || item
          : {};

      console.log("CSP_VIOLATION", {
        documentUri: String(
          data["document-uri"] || data.documentURL || ""
        ).slice(0, 500),

        directive: String(
          data["violated-directive"] ||
          data.effectiveDirective ||
          data["effective-directive"] || ""
        ).slice(0, 200),

        blockedUri: String(
          data["blocked-uri"] || data.blockedURL || ""
        ).slice(0, 500),

        sourceFile: String(
          data["source-file"] || data.sourceFile || ""
        ).slice(0, 500),

        lineNumber:
          Number(data["line-number"] || data.lineNumber) || 0,

        columnNumber:
          Number(data["column-number"] || data.columnNumber) || 0,

        disposition: String(data.disposition || "").slice(0, 50)
            });
    }

    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" }
    });

  } catch (error) {
    console.error("CSP report processing error:", error);
    return new Response(null, { status: 400 });
  }
}

// Database health check
if (url.pathname === "/api/health") {
  if (request.method !== "GET") {
    return json({
      success: false,
      message: "Method not allowed."
    }, 405);
  }

  try {
    await env.DB.prepare("SELECT 1").first();

    return json({
      success: true,
      message: "Service is operational."
    });

  } catch {
    return json({
      success: false,
      message: "Service temporarily unavailable."
    }, 503);
  }
}


    // Save public customer enquiries
    if (url.pathname === "/api/enquiries") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }
      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }
      const ip =
        request.headers.get("CF-Connecting-IP") || "unknown";

      const { success } = await env.ENQUIRY_LIMITER.limit({
        key: ip
      });

      if (!success) {
        return json({
          success: false,
          message: "Too many enquiries. Please wait a minute before trying again."
        }, 429);
      }

      try {
        const parsed = await readJson(request, 8192);

        if (!parsed.success) {
          return json({
            success: false,
            message: parsed.status === 413
              ? "Request data is too large."
              : "Invalid request data."
          }, parsed.status);
        }

        const data = parsed.data;

        const fullName = String(data.fullName || "").trim();
        const phone = String(data.phone || "").trim();
        const email = String(data.email || "").trim();
        const businessType = String(data.businessType || "").trim();
        const service = String(data.service || "").trim();
        const packageSelected = String(data.packageSelected || "").trim();
        const projectDetails = String(data.projectDetails || "").trim();

        if (
          !fullName ||
          !service ||
          !projectDetails ||
          (!phone && !email)
        ) {
          return json({
            success: false,
            message: "Please provide your name, service, project details and at least one contact method."
          }, 400);
        }

        if (
          fullName.length > 100 ||
          phone.length > 30 ||
          email.length > 254 ||
businessType.length > 100 ||
service.length > 100 ||
packageSelected.length > 150 ||
projectDetails.length > 3000
        ) {
          return json({
            success: false,
            message: "Some fields are too long. Please shorten your information."
          }, 400);
        }

        if (
          email &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return json({
            success: false,
            message: "Please provide a valid email address."
          }, 400);
        }

     await env.DB.batch([
  env.DB.prepare(`
    INSERT INTO customers
    (full_name, phone, email, business_type)
    VALUES (?, ?, ?, ?)
  `).bind(
    fullName,
    phone || null,
    email || null,
    businessType || null
  ),

 env.DB.prepare(`
    INSERT INTO enquiries
    (customer_id, service, project_details, package_selected)
    VALUES (last_insert_rowid(), ?, ?, ?)
  `).bind(
    service,
    projectDetails,
    packageSelected || null
  )
]);

        return json({
          success: true,
          message: "Your enquiry has been received."
        }, 201);

      } catch {
        return json({
          success: false,
          message: "Unable to save your enquiry. Please try again."
        }, 500);
      }
    }
    
    // Track Digital Store product interest clicks
    if (url.pathname === "/api/store-activity") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

      const ip =
        request.headers.get("CF-Connecting-IP") || "unknown";

      const { success } = await env.ENQUIRY_LIMITER.limit({
  key: "store-activity:" + ip
});

      if (!success) {
        return json({
          success: false,
          message: "Too many requests."
        }, 429);
      }

      try {
        const parsed = await readJson(request, 2048);

        if (!parsed.success) {
          return json({
            success: false,
            message: "Invalid request data."
          }, parsed.status);
        }

        const productName = String(
          parsed.data.product_name || ""
        ).trim();

        const allowedProducts = [
          "Website Growth Checkup",
          "SEO Starter Audit",
          "Meta Ads Account Health Check",
          "Canva Social Media Starter Pack",
          "Canva Advertising Creative Pack",
          "30-Day Content Calendar Kit",
          "Digital Marketing Growth Playbook",
          "Website Care & SEO Tune-Up"
        ];

        if (!allowedProducts.includes(productName)) {
          return json({
            success: false,
            message: "Invalid product."
          }, 400);
        }

        await env.DB.prepare(`
          INSERT INTO store_enquiry_activity (product_name)
          VALUES (?)
        `).bind(productName).run();

        return json({
          success: true,
          message: "Store activity recorded."
        }, 201);

      } catch (error) {
        console.error("Store activity error:", error);

        return json({
          success: false,
          message: "Unable to record store activity."
        }, 500);
      }
    }

    // Save Resources email waitlist subscriptions
    if (url.pathname === "/api/resource-waitlist") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

      const ip =
        request.headers.get("CF-Connecting-IP") || "unknown";

      const { success } = await env.ENQUIRY_LIMITER.limit({
        key: "resource-waitlist:" + ip
      });

      if (!success) {
        return json({
          success: false,
          message: "Too many attempts. Please try again later."
        }, 429);
      }

      try {
        const parsed = await readJson(request, 2048);

        if (!parsed.success) {
          return json({
            success: false,
            message: parsed.status === 413
              ? "Request data is too large."
              : "Invalid request data."
          }, parsed.status);
        }

        const email = String(parsed.data.email || "")
          .trim()
          .toLowerCase();

        if (
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
          return json({
            success: false,
            message: "Please provide a valid email address."
          }, 400);
        }

        const result = await env.DB.prepare(`
          INSERT OR IGNORE INTO resource_waitlist (email)
          VALUES (?)
        `).bind(email).run();

        if (result.meta.changes === 0) {
          return json({
            success: true,
            message: "This email is already on our notification list. Thank you!"
          }, 200);
        }

        return json({
          success: true,
          message: "Thank you! Your email has been added successfully. We'll notify you when new resources arrive."
        }, 201);

      } catch {
        return json({
          success: false,
          message: "Unable to save your email. Please try again later."
        }, 500);
      }
    }

    // Admin login
    if (url.pathname === "/api/admin/login") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

      const ip =
        request.headers.get("CF-Connecting-IP") || "unknown";

      const { success } = await env.LOGIN_LIMITER.limit({
        key: ip
      });

      if (!success) {
        return json({
          success: false,
          message: "Too many login attempts. Please wait 60 seconds and try again."
        }, 429);
      }

      try {
        if (
          !env.ADMIN_EMAIL ||
          !env.ADMIN_PASSWORD ||
          !env.SESSION_SECRET
        ) {
          return json({
            success: false,
            message: "Admin login is not configured."
          }, 500);
        }

        const parsed = await readJson(request, 4096);

        if (!parsed.success) {
          return json({
            success: false,
            message: parsed.status === 413
              ? "Login data is too large."
              : "Invalid login data."
          }, parsed.status);
        }

        const data = parsed.data;

        const email = String(data.email || "")
          .trim()
          .toLowerCase();

        const password = String(data.password || "");

        const correctEmail = constantTimeEqual(
          email,
          String(env.ADMIN_EMAIL).trim().toLowerCase()
        );

        const correctPassword = constantTimeEqual(
          password,
          String(env.ADMIN_PASSWORD)
        );

        if (!correctEmail || !correctPassword) {
          return json({
            success: false,
            message: "Incorrect email or password."
          }, 401);
        }

        const token = await createSession(
  email,
  env.SESSION_SECRET,
  env.DB
);

        return json({
          success: true,
          message: "Login successful."
        }, 200, {
          "Set-Cookie": sessionCookie(token)
        });

      } catch {
        return json({
          success: false,
          message: "Unable to complete login."
        }, 500);
      }
    }

    // Check admin login status
    if (url.pathname === "/api/admin/session") {
      if (request.method !== "GET") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

     const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);
      return json({
        authenticated: Boolean(session),
        email: session ? session.email : null
      });
    }

    // Admin logout
if (url.pathname === "/api/admin/logout") {
  if (request.method !== "POST") {
    return json({
      success: false,
      message: "Method not allowed."
    }, 405);
  }

  if (!sameOrigin(request)) {
    return json({
      success: false,
      message: "Request not allowed."
    }, 403);
  }

  try {
    const session = await verifySession(
      request,
      env.SESSION_SECRET || "",
      env.DB
    );

    if (session) {
      await env.DB.prepare(`
        UPDATE admin_sessions
        SET revoked_at = ?
        WHERE session_id = ?
          AND revoked_at IS NULL
      `).bind(
        Math.floor(Date.now() / 1000),
        session.sid
      ).run();
    }

    return json({
      success: true,
      message: "Logged out."
    }, 200, {
      "Set-Cookie": expiredCookie()
    });

  } catch {
    return json({
      success: false,
      message: "Could not revoke session. Please try again."
    }, 500);
  }
}
    // Edit an existing enquiry
    if (url.pathname === "/api/admin/enquiries/edit") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

   const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);
      if (!session) {
        return json({
          success: false,
          message: "Please log in."
        }, 401);
      }

      try {
        const parsed = await readJson(request, 4096);

        if (!parsed.success) {
          return json({
            success: false,
            message: parsed.status === 413
              ? "Request data is too large."
              : "Invalid request data."
          }, parsed.status);
        }

        const data = parsed.data;
        const enquiryId = Number(data.enquiryId);
        const service = String(data.service || "").trim();
        const projectDetails = String(
          data.projectDetails || ""
        ).trim();

        if (
          !Number.isInteger(enquiryId) ||
          enquiryId < 1 ||
          !service ||
          service.length > 150 ||
          projectDetails.length > 5000
        ) {
          return json({
            success: false,
            message: "Invalid enquiry details."
          }, 400);
        }

        const result = await env.DB.prepare(`
          UPDATE enquiries
          SET service = ?, project_details = ?
          WHERE id = ?
        `).bind(
          service,
          projectDetails || null,
          enquiryId
        ).run();

        if (!result.meta.changes) {
          return json({
            success: false,
            message: "Enquiry not found."
          }, 404);
        }

        return json({
          success: true,
          message: "Enquiry updated successfully."
        });

      } catch {
        return json({
          success: false,
          message: "Unable to edit enquiry."
        }, 500);
      }
    }
    // Delete an existing enquiry
    if (url.pathname === "/api/admin/enquiries/delete") {
      if (request.method !== "POST") {
        return json({
          success: false,
          message: "Method not allowed."
        }, 405);
      }

      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

    const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);

      if (!session) {
        return json({
          success: false,
          message: "Please log in."
        }, 401);
      }

      try {
        const parsed = await readJson(request, 1024);

        if (!parsed.success) {
          return json({
            success: false,
            message: "Invalid request data."
          }, parsed.status);
        }

        const enquiryId = Number(parsed.data.enquiryId);

        if (
          !Number.isInteger(enquiryId) ||
          enquiryId < 1
        ) {
          return json({
            success: false,
            message: "Invalid enquiry ID."
          }, 400);
        }

        const result = await env.DB.prepare(`
          DELETE FROM enquiries
          WHERE id = ?
        `).bind(enquiryId).run();

        if (!result.meta.changes) {
          return json({
            success: false,
            message: "Enquiry not found."
          }, 404);
        }

        return json({
          success: true,
          message: "Enquiry deleted successfully."
        });

      } catch {
        return json({
          success: false,
          message: "Unable to delete enquiry."
        }, 500);
      }
    }
// Update enquiry status
if (url.pathname === "/api/admin/enquiries/status") {
  if (request.method !== "POST") {
    return json({
      success: false,
      message: "Method not allowed."
    }, 405);
  }

  if (!sameOrigin(request)) {
    return json({
      success: false,
      message: "Request not allowed."
    }, 403);
  }

  const session = await verifySession(
    request,
    env.SESSION_SECRET || "",
    env.DB
  );

  if (!session) {
    return json({
      success: false,
      message: "Please log in."
    }, 401);
  }

  try {
    const parsed = await readJson(request, 4096);

    if (!parsed.success) {
      return json({
        success: false,
        message: parsed.status === 413
          ? "Request data is too large."
          : "Invalid request data."
      }, parsed.status);
    }

    const data = parsed.data;
    const enquiryId = Number(data.enquiryId);
    const status = String(data.status || "").trim();

    const allowedStatuses = [
      "New",
      "Contacted",
      "In Progress",
      "Completed"
    ];

    if (
      !Number.isInteger(enquiryId) ||
      enquiryId < 1 ||
      !allowedStatuses.includes(status)
    ) {
      return json({
        success: false,
        message: "Invalid enquiry ID or status."
      }, 400);
    }

    const result = await env.DB.prepare(`
      UPDATE enquiries
      SET status = ?
      WHERE id = ?
    `).bind(status, enquiryId).run();

    if (!result.meta.changes) {
      return json({
        success: false,
        message: "Enquiry not found."
      }, 404);
    }

    return json({
      success: true,
      message: "Enquiry status updated successfully."
    });

  } catch (error) {
    console.error("Enquiry status update error:", error);

    return json({
      success: false,
      message: "Unable to update enquiry status."
    }, 500);
  }
}

// Load customer enquiries
if (url.pathname === "/api/admin/enquiries") {
  if (request.method !== "GET") {
    return json({
      success: false,
      message: "Method not allowed."
    }, 405);
  }

  const session = await verifySession(
    request,
    env.SESSION_SECRET || "",
    env.DB
  );

  if (!session) {
    return json({
      success: false,
      message: "Please log in to access customer enquiries."
    }, 401);
  }

  try {
    const result = await env.DB.prepare(`
      SELECT
        customers.id AS customer_id,
        customers.full_name,
        customers.phone,
        customers.email,
        customers.business_type,
        enquiries.id AS enquiry_id,
        enquiries.service,
        enquiries.project_details,
        enquiries.status,
        enquiries.created_at
      FROM enquiries
      JOIN customers
        ON customers.id = enquiries.customer_id
      ORDER BY enquiries.id DESC
    `).all();

    return json({
      success: true,
      enquiries: result.results || []
    });

  } catch (error) {
    console.error("Load enquiries error:", error);

    return json({
      success: false,
      message: "Unable to load enquiries."
    }, 500);
  }
}
      
// Protected Digital Store Activity
if (url.pathname === "/api/admin/store-activity") {
  if (request.method !== "GET") {
    return json({
      success: false,
      message: "Method not allowed."
    }, 405);
  }

  const session = await verifySession(
    request,
    env.SESSION_SECRET || "",
    env.DB
  );

  if (!session) {
    return json({
      success: false,
      message: "Please log in to access store activity."
    }, 401);
  }

  try {
    const result = await env.DB.prepare(`
      SELECT id, product_name, created_at
      FROM store_enquiry_activity
      ORDER BY created_at DESC, id DESC
    `).all();

    return json({
      success: true,
      activities: result.results || []
    });

  } catch (error) {
    console.error("Load store activity error:", error);

    return json({
      success: false,
      message: "Unable to load store activity."
    }, 500);
  }
}


// Protected Resources subscribers
if (url.pathname === "/api/admin/resource-waitlist") {
  const session = await verifySession(
    request,
    env.SESSION_SECRET || "",
    env.DB
  );

  if (!session) {
    return json({
      success: false,
      message: "Please log in to access subscribers."
    }, 401);
  }

  try {
    // GET: Load Resources subscribers
    if (request.method === "GET") {
      const result = await env.DB.prepare(`
        SELECT id, email, created_at
        FROM resource_waitlist
        ORDER BY created_at DESC
      `).all();

      return json({
        success: true,
        subscribers: result.results || []
      });
    }

    // DELETE: Remove a subscriber
    if (request.method === "DELETE") {
      if (!sameOrigin(request)) {
        return json({
          success: false,
          message: "Request not allowed."
        }, 403);
      }

      const parsed = await readJson(request, 2048);

      if (!parsed.success) {
        return json({
          success: false,
          message: "Invalid request data."
        }, parsed.status);
      }

      const subscriberId = Number(
        parsed.data.subscriberId
      );

      if (
        !Number.isSafeInteger(subscriberId) ||
        subscriberId <= 0
      ) {
        return json({
          success: false,
          message: "Invalid subscriber ID."
        }, 400);
      }

      const result = await env.DB.prepare(`
        DELETE FROM resource_waitlist
        WHERE id = ?
      `).bind(subscriberId).run();

      if (result.meta.changes === 0) {
        return json({
          success: false,
          message: "Subscriber not found."
        }, 404);
      }

      return json({
        success: true,
        message: "Subscriber deleted successfully."
      });
    }

    return json({
      success: false,
      message: "Method not allowed."
    }, 405);

  } catch (error) {
    console.error("Resources subscribers error:", error);

    return json({
      success: false,
      message: "Unable to process subscribers request."
    }, 500);
  }
}

    // Protected CRM customers
    if (url.pathname === "/api/admin/customers") {
const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);
      if (!session) {
        return json({
          success: false,
          message: "Please log in to access customers."
        }, 401);
      }

      try {
                // POST: Create a customer manually
        if (request.method === "POST") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Invalid request origin."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Request data is too large."
                : "Invalid request data."
            }, parsed.status);
          }

          const data = parsed.data;

          const fullName = String(data.full_name || "").trim();
          const phone = String(data.phone || "").trim();
          const email = String(data.email || "").trim();
          const businessType = String(data.business_type || "").trim();

          if (!fullName || fullName.length > 120) {
            return json({
              success: false,
              message: "Enter a valid customer name."
            }, 400);
          }

          if (
            phone.length > 30 ||
            email.length > 254 ||
            businessType.length > 120
          ) {
            return json({
              success: false,
              message: "One or more customer fields are too long."
            }, 400);
          }

          if (
            email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
          ) {
            return json({
              success: false,
              message: "Enter a valid email address."
            }, 400);
          }

          await env.DB.prepare(`
            INSERT INTO customers
            (full_name, phone, email, business_type)
            VALUES (?, ?, ?, ?)
          `).bind(
            fullName,
            phone || null,
            email || null,
            businessType || null
          ).run();

          return json({
            success: true,
            message: "Customer created successfully."
          }, 201);
        }
        // GET: Load customers
        if (request.method === "GET") {
          const result = await env.DB.prepare(`
            SELECT
              id,
              full_name,
              phone,
              email,
              business_type,
              created_at
            FROM customers
            ORDER BY id DESC
          `).all();

          return json({
            success: true,
            customers: result.results || []
          });
        }

        // PUT: Edit a customer
        if (request.method === "PUT") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Invalid request origin."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

if (!parsed.success) {
  return json({
    success: false,
    message: parsed.status === 413
      ? "Request data is too large."
      : "Invalid request data."
  }, parsed.status);
}

const data = parsed.data;

          const customerId = Number(data.customerId);
          const fullName = String(data.full_name || "").trim();
          const phone = String(data.phone || "").trim();
          const email = String(data.email || "").trim();
          const businessType = String(data.business_type || "").trim();

          if (!Number.isInteger(customerId) || customerId < 1) {
            return json({
              success: false,
              message: "Invalid customer ID."
            }, 400);
          }

          if (!fullName || fullName.length > 120) {
            return json({
              success: false,
              message: "Enter a valid customer name."
            }, 400);
          }

          if (
            phone.length > 30 ||
            email.length > 254 ||
            businessType.length > 120
          ) {
            return json({
              success: false,
              message: "One or more customer fields are too long."
            }, 400);
          }
       if (
            email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
          ) {
            return json({
              success: false,
              message: "Enter a valid email address."
            }, 400);
          }
          const existing = await env.DB.prepare(`
            SELECT id
            FROM customers
            WHERE id = ?
          `).bind(customerId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Customer not found."
            }, 404);
          }

          await env.DB.prepare(`
            UPDATE customers
            SET
              full_name = ?,
              phone = ?,
              email = ?,
              business_type = ?
            WHERE id = ?
          `).bind(
            fullName,
            phone || null,
            email || null,
            businessType || null,
            customerId
          ).run();

          return json({
            success: true,
            message: "Customer updated successfully."
          });
        }

        // DELETE: Delete a customer without linked records
        if (request.method === "DELETE") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Invalid request origin."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

if (!parsed.success) {
  return json({
    success: false,
    message: parsed.status === 413
      ? "Request data is too large."
      : "Invalid request data."
  }, parsed.status);
}

const data = parsed.data;
          const customerId = Number(data.customerId);

          if (!Number.isInteger(customerId) || customerId < 1) {
            return json({
              success: false,
              message: "Invalid customer ID."
            }, 400);
          }

          const existing = await env.DB.prepare(`
            SELECT id
            FROM customers
            WHERE id = ?
          `).bind(customerId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Customer not found."
            }, 404);
          }

          const related = await env.DB.prepare(`
            SELECT
              (SELECT COUNT(*) FROM enquiries WHERE customer_id = ?) AS enquiries,
              (SELECT COUNT(*) FROM customer_notes WHERE customer_id = ?) AS notes,
              (SELECT COUNT(*) FROM projects WHERE customer_id = ?) AS projects,
              (SELECT COUNT(*) FROM orders WHERE customer_id = ?) AS orders
          `).bind(
            customerId,
            customerId,
            customerId,
            customerId
          ).first();

          if (
            related.enquiries > 0 ||
            related.notes > 0 ||
            related.projects > 0 ||
            related.orders > 0
          ) {
            return json({
              success: false,
              message: "This customer has linked enquiries or other records. The customer cannot be deleted because we must preserve your CRM history."
            }, 409);
          }

          await env.DB.prepare(`
            DELETE FROM customers
            WHERE id = ?
          `).bind(customerId).run();

          return json({
            success: true,
            message: "Customer deleted successfully."
          });
        }

        return json({
          success: false,
          message: "Method not allowed."
        }, 405);

        } catch (error) {
        console.error("Customer request error:", error);

        return json({
          success: false,
          message: "Unable to process customer request."
        }, 500);
      }
    }

    
    // Protected customer notes and follow-ups
    if (url.pathname === "/api/admin/customer-notes") {
    const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);
      if (!session) {
        return json({
          success: false,
          message: "Please log in."
        }, 401);
      }

      try {
        // GET: Load customer notes
        if (request.method === "GET") {
          const customerId = Number(
            url.searchParams.get("customerId")
          );

          if (
            !Number.isInteger(customerId) ||
            customerId < 1
          ) {
            return json({
              success: false,
              message: "Invalid customer ID."
            }, 400);
          }

          const result = await env.DB.prepare(`
            SELECT
              id,
              customer_id,
              note,
              follow_up_date,
              created_at
            FROM customer_notes
            WHERE customer_id = ?
            ORDER BY id DESC
          `).bind(customerId).all();

          return json({
            success: true,
            notes: result.results || []
          });
        }

        // POST: Create a new customer note
        if (request.method === "POST") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Request data is too large."
                : "Invalid request data."
            }, parsed.status);
          }

          const data = parsed.data;
          const customerId = Number(data.customerId);
          const note = String(data.note || "").trim();
          const followUpDate = String(
            data.followUpDate || ""
          ).trim();

          if (
            !Number.isInteger(customerId) ||
            customerId < 1 ||
            !note ||
            note.length > 5000
          ) {
            return json({
              success: false,
              message: "Please provide a valid customer and note."
            }, 400);
          }

      if (followUpDate && !isValidDate(followUpDate)) {
            return json({
              success: false,
              message: "Invalid follow-up date."
            }, 400);
          }

          const customer = await env.DB.prepare(`
            SELECT id FROM customers WHERE id = ?
          `).bind(customerId).first();

          if (!customer) {
            return json({
              success: false,
              message: "Customer not found."
            }, 404);
          }

          await env.DB.prepare(`
            INSERT INTO customer_notes (
              customer_id,
              note,
              follow_up_date
            )
            VALUES (?, ?, ?)
          `).bind(
            customerId,
            note,
            followUpDate || null
          ).run();

          return json({
            success: true,
            message: "Customer note saved successfully."
          });
        }

        // PUT: Edit an existing customer note
        if (request.method === "PUT") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Request data is too large."
                : "Invalid request data."
            }, parsed.status);
          }

          const data = parsed.data;
          const noteId = Number(data.noteId);
          const customerId = Number(data.customerId);
          const note = String(data.note || "").trim();
          const followUpDate = String(
            data.followUpDate || ""
          ).trim();

          if (
            !Number.isInteger(noteId) ||
            noteId < 1 ||
            !Number.isInteger(customerId) ||
            customerId < 1 ||
            !note ||
            note.length > 5000
          ) {
            return json({
              success: false,
              message: "Please provide valid note details."
            }, 400);
          }

        if (followUpDate && !isValidDate(followUpDate)) {
            return json({
              success: false,
              message: "Invalid follow-up date."
            }, 400);
          }

          const existingNote = await env.DB.prepare(`
            SELECT id
            FROM customer_notes
            WHERE id = ? AND customer_id = ?
          `).bind(noteId, customerId).first();

          if (!existingNote) {
            return json({
              success: false,
              message: "Customer note not found."
            }, 404);
          }

          await env.DB.prepare(`
            UPDATE customer_notes
            SET note = ?, follow_up_date = ?
            WHERE id = ? AND customer_id = ?
          `).bind(
            note,
            followUpDate || null,
            noteId,
            customerId
          ).run();

          return json({
            success: true,
            message: "Customer note updated successfully."
          });
        }

        // DELETE: Remove an existing customer note
        if (request.method === "DELETE") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 8192);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Request data is too large."
                : "Invalid request data."
            }, parsed.status);
          }

          const data = parsed.data;
          const noteId = Number(data.noteId);
          const customerId = Number(data.customerId);

          if (
            !Number.isInteger(noteId) ||
            noteId < 1 ||
            !Number.isInteger(customerId) ||
            customerId < 1
          ) {
            return json({
              success: false,
              message: "Invalid note details."
            }, 400);
          }

          const existingNote = await env.DB.prepare(`
            SELECT id
            FROM customer_notes
            WHERE id = ? AND customer_id = ?
          `).bind(noteId, customerId).first();

          if (!existingNote) {
            return json({
              success: false,
              message: "Customer note not found."
            }, 404);
          }

          await env.DB.prepare(`
            DELETE FROM customer_notes
            WHERE id = ? AND customer_id = ?
          `).bind(noteId, customerId).run();

          return json({
            success: true,
            message: "Customer note deleted successfully."
          });
        }

        return json({
          success: false,
          message: "Method not allowed."
        }, 405);

     } catch (error) {
  console.error("Customer notes request error:", error);

  return json({
    success: false,
    message: "Unable to process customer notes."
  }, 500);
}
    }

    // Protected CRM project management
    if (url.pathname === "/api/admin/projects") {
      const session = await verifySession(
  request,
  env.SESSION_SECRET || "",
  env.DB
);

      if (!session) {
        return json({
          success: false,
          message: "Please log in to manage projects."
        }, 401);
      }

      try {
        const allowedStatuses = [
          "Planning",
          "In Progress",
          "On Hold",
          "Completed"
        ];

        // Load projects
        if (request.method === "GET") {
          const result = await env.DB.prepare(`
            SELECT
              projects.id,
              projects.customer_id,
              projects.project_name,
              projects.status,
              projects.notes,
              projects.created_at,
              customers.full_name,
              customers.phone
            FROM projects
            LEFT JOIN customers
              ON projects.customer_id = customers.id
            ORDER BY projects.id DESC
          `).all();

          return json({
            success: true,
            projects: result.results || []
          });
        }

        // Create a project
        if (request.method === "POST") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 16384);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Project data is too large."
                : "Invalid project data."
            }, parsed.status);
          }

          const data = parsed.data;

          const customerId = Number(data.customerId);

          const projectName = String(
            data.projectName || ""
          ).trim();

          const status = String(
            data.status || "Planning"
          ).trim();

          const notes = String(data.notes || "").trim();

          if (
            !Number.isInteger(customerId) ||
            customerId < 1 ||
            !projectName ||
            projectName.length > 200 ||
            notes.length > 5000 ||
            !allowedStatuses.includes(status)
          ) {
            return json({
              success: false,
              message: "Please provide valid project details."
            }, 400);
          }

          const customer = await env.DB.prepare(`
            SELECT id FROM customers WHERE id = ?
          `).bind(customerId).first();

          if (!customer) {
            return json({
              success: false,
              message: "Customer not found."
            }, 404);
          }

          await env.DB.prepare(`
            INSERT INTO projects (
              customer_id,
              project_name,
              status,
              notes
            )
            VALUES (?, ?, ?, ?)
          `).bind(
            customerId,
            projectName,
            status,
            notes
          ).run();

          return json({
            success: true,
            message: "Project created successfully."
          });
        }

        // Update an existing project
        if (request.method === "PUT") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 16384);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Project data is too large."
                : "Invalid project data."
            }, parsed.status);
          }

          const data = parsed.data;

          const projectId = Number(data.projectId);
          const customerId = Number(data.customerId);

          const projectName = String(
            data.projectName || ""
          ).trim();

          const status = String(
            data.status || ""
          ).trim();

          const notes = String(
            data.notes || ""
          ).trim();

          if (
            !Number.isInteger(projectId) ||
            projectId < 1 ||
            !Number.isInteger(customerId) ||
            customerId < 1 ||
            !projectName ||
            projectName.length > 200 ||
            notes.length > 5000 ||
            !allowedStatuses.includes(status)
          ) {
            return json({
              success: false,
              message: "Please provide valid project details."
            }, 400);
          }

          const customer = await env.DB.prepare(`
            SELECT id FROM customers WHERE id = ?
          `).bind(customerId).first();

          if (!customer) {
            return json({
              success: false,
              message: "Customer not found."
            }, 404);
          }

          const result = await env.DB.prepare(`
            UPDATE projects
            SET
              customer_id = ?,
              project_name = ?,
              status = ?,
              notes = ?
            WHERE id = ?
          `).bind(
            customerId,
            projectName,
            status,
            notes,
            projectId
          ).run();

          if (!result.meta.changes) {
            return json({
              success: false,
              message: "Project not found."
            }, 404);
          }

          return json({
            success: true,
            message: "Project updated successfully."
          });
        }

        // Delete a project
        if (request.method === "DELETE") {
          if (!sameOrigin(request)) {
            return json({
              success: false,
              message: "Request not allowed."
            }, 403);
          }

          const parsed = await readJson(request, 4096);

          if (!parsed.success) {
            return json({
              success: false,
              message: parsed.status === 413
                ? "Request data is too large."
                : "Invalid request data."
            }, parsed.status);
          }

          const data = parsed.data;
          const projectId = Number(data.projectId);

          if (
            !Number.isInteger(projectId) ||
            projectId < 1
          ) {
            return json({
              success: false,
              message: "Invalid project ID."
            }, 400);
          }

          const result = await env.DB.prepare(`
            DELETE FROM projects
            WHERE id = ?
          `).bind(projectId).run();

          if (!result.meta.changes) {
            return json({
              success: false,
              message: "Project not found."
            }, 404);
          }

          return json({
            success: true,
            message: "Project deleted successfully."
          });
        }

        return json({
          success: false,
          message: "Method not allowed."
        }, 405);

       } catch (error) {
        console.error("Projects request error:", error);

        return json({
          success: false,
          message: "Unable to process projects."
        }, 500);
      }
    }
    // Block access to private project files
const pathname = new URL(request.url).pathname;

const blockedFiles = [
  "/worker.js",
  "/worker.js.map",
  "/wrangler.json",
  "/wrangler.jsonc",
  "/.dev.vars",
  "/.env",
  "/package.json",
  "/package-lock.json",
  "/.assetsignore"
];

if (
  blockedFiles.includes(pathname) ||
  pathname === "/.git" ||
  pathname.startsWith("/.git/") ||
  pathname === "/.github" ||
  pathname.startsWith("/.github/") ||
  pathname.startsWith("/.env.")
) {
  return new Response("Not Found", { status: 404 });
}

// Continue serving the public website
const response = await env.ASSETS.fetch(request);

const headers = new Headers(response.headers);

headers.set("Strict-Transport-Security", "max-age=31536000");
headers.set("X-Frame-Options", "SAMEORIGIN");
headers.set("X-Content-Type-Options", "nosniff");
headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
headers.set(
  "Content-Security-Policy-Report-Only",
  "default-src 'self'; " +
  "base-uri 'self'; " +
  "object-src 'none'; " +
  "frame-ancestors 'self'; " +
  "form-action 'self'; " +
  "frame-src 'self'; " +
  "script-src 'self'; " +
  "style-src 'self' https://fonts.googleapis.com; " +
  "font-src 'self' https://fonts.gstatic.com; " +
  "img-src 'self'; " +
  "connect-src 'self'; " +
"report-uri /api/csp-report"
);
const newResponse = new Response(response.body, {
  status: response.status,
  statusText: response.statusText,
  headers
});

return newResponse;
  }
};
