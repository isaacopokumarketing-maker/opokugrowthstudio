
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      try {
        await env.DB.prepare("SELECT 1").first();

        return Response.json({
          success: true,
          message: "Opoku Growth Studio backend is connected to D1."
        });
      } catch (error) {
        return Response.json({
          success: false,
          message: "Database connection failed."
        }, { status: 500 });
      }
    }

    return new Response("Opoku Growth Studio backend is running.");
  }
};
