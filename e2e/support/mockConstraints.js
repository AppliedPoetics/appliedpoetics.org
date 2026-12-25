const API_BASE = "https://api.appliedpoetics.org/v1";

export async function mockConstraint(
  page,
  fixture,
  { result = fixture.mockResult, status = 200, error = "Mock constraint failure" } = {}
) {
  const requests = [];
  const url = `${API_BASE}/${fixture.endpoint}`;

  await page.route(url, async (route) => {
    const request = route.request();
    requests.push({
      method: request.method(),
      body: request.postDataJSON(),
    });

    const successful = status >= 200 && status < 300;
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(successful ? { result } : { error }),
    });
  });

  return { requests, url };
}
