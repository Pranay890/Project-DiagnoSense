export const url = (name: string) =>
  (process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : "")) +
  "/api/" +
  name;
