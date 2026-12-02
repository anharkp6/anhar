export const githubPagesUrl = "https://anharkp6.github.io/anhar/";
export const intakeOrigin = "https://anhar-portfolio-intake.widebean3.chatgpt.site";

export function publicUrl() {
  const url = new URL(process.env.PUBLIC_SITE_URL || "http://localhost:3000/");
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw Error("PUBLIC_SITE_URL must be a site origin such as https://portfolio.example/.");
  }
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw Error("PUBLIC_SITE_URL must use HTTPS outside local development.");
  }
  return url;
}
