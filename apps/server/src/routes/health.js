
export function handleHealthRoute(req, res) {
  if (
    req.method !== "GET" ||
    req.url !== "/api/health"
  ) {
    return false;
  }

  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8"
  });

  res.end(JSON.stringify({
    status: "ok",
    service: "atp-rhizome-api"
  }));

  return true;
}
