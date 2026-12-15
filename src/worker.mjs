export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      if (request.method !== "GET") {
        return new Response(null, {status: 405, headers: {Allow: "GET"}});
      }
      return Response.json({service:"UnciClass",version:"0.1.0",status:"ok",mode:"demo"}, {
        headers: {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"}
      });
    }
    if (url.pathname.startsWith("/api/")) {
      return Response.json({error:"Rota não encontrada"}, {status:404});
    }
    return env.ASSETS.fetch(request);
  }
};
