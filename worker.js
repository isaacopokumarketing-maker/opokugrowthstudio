export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Check database connection
    if (url.pathname === "/api/health") {
      try {
        await env.DB.prepare("SELECT 1").first();

        return Response.json({
          success: true,
          message: "Database connected."
        });
      } catch (error) {
        return Response.json({
          success: false,
          message: "Database connection failed."
        }, { status: 500 });
      }
    }

    // Save customer enquiries
    if (url.pathname === "/api/enquiries") {
      if (request.method !== "POST") {
        return Response.json({
          success: false,
          message: "Method not allowed."
        }, { status: 405 });
      }

      try {
        const data = await request.json();

        const fullName = String(data.fullName || "").trim();
        const phone = String(data.phone || "").trim();
        const email = String(data.email || "").trim();
        const businessType = String(data.businessType || "").trim();
        const service = String(data.service || "").trim();
        const projectDetails = String(data.projectDetails || "").trim();

        if (
          !fullName ||
          !service ||
          !projectDetails ||
          (!phone && !email)
        ) {
          return Response.json({
            success: false,
            message: "Please provide your name, service, project details and at least one contact method."
          }, { status: 400 });
        }

        if (
          fullName.length > 150 ||
          phone.length > 30 ||
          email.length > 254 ||
          businessType.length > 100 ||
          service.length > 150 ||
          projectDetails.length > 5000
        ) {
          return Response.json({
            success: false,
            message: "One or more fields are too long."
          }, { status: 400 });
        }

        const customer = await env.DB.prepare(`
          INSERT INTO customers
          (full_name, phone, email, business_type)
          VALUES (?, ?, ?, ?)
        `).bind(
          fullName,
          phone || null,
          email || null,
          businessType || null
        ).run();

        const customerId = customer.meta.last_row_id;

        await env.DB.prepare(`
          INSERT INTO enquiries
          (customer_id, service, project_details)
          VALUES (?, ?, ?)
        `).bind(
          customerId,
          service,
          projectDetails
        ).run();

        return Response.json({
          success: true,
          message: "Your enquiry has been received."
        }, { status: 201 });

      } catch (error) {
        return Response.json({
          success: false,
          message: "Unable to save your enquiry. Please try again."
        }, { status: 500 });
      }
    }

    // Continue serving the existing website
    return env.ASSETS.fetch(request);
  }
};
