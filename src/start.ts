import { createMiddleware, createStart } from "@tanstack/react-start";
import { isHttpsRequest } from "@/lib/server/auth";
import { applySecurityHeaders } from "@/lib/server/security";

const securityHeadersMiddleware = createMiddleware({ type: "request" }).server(
  async ({ next, request }) => {
    const result = await next();
    const isHttps = isHttpsRequest(request);
    const contentType = result.response.headers.get("content-type")?.toLowerCase() ?? "";
    const isHtml = contentType.includes("text/html");
    const isProd = process.env.NODE_ENV === "production";

    try {
      applySecurityHeaders(result.response.headers, { isHttps, isHtml, isProd });
      return result;
    } catch {
      const headers = new Headers(result.response.headers);
      applySecurityHeaders(headers, { isHttps, isHtml, isProd });
      return {
        ...result,
        response: new Response(result.response.body, {
          status: result.response.status,
          statusText: result.response.statusText,
          headers,
        }),
      };
    }
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware],
}));
