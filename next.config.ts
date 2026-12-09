import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next.js requires inline/eval for its dev runtime and hydration payloads
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : "standalone",
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        source: "/managed-research/pay/:id",
        headers: [{
          key: "Content-Security-Policy",
          value: securityHeaders.find(({ key }) => key === "Content-Security-Policy")!.value
            .replace("script-src 'self'", "script-src 'self' https://checkout.razorpay.com")
            .replace("connect-src 'self'", "connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com")
            .replace("img-src 'self' data: blob:", "img-src 'self' data: blob: https://cdn.razorpay.com https://checkout.razorpay.com")
            .replace("form-action 'self'", "frame-src https://razorpay.com https://api.razorpay.com https://checkout.razorpay.com; form-action 'self' https://razorpay.com https://api.razorpay.com"),
        }],
      },
      {
        source: "/api/chatgpt/oauth/authorize",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Content-Security-Policy",
            value: securityHeaders.find(({ key }) => key === "Content-Security-Policy")!.value
              .replace("form-action 'self'", "form-action 'self' https://chatgpt.com"),
          },
        ],
      },
    ];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
