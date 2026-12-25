const API_BASE = "https://api.appliedpoetics.org/v1";

export async function mockConstraint(
  page,
  fixture,
  { result = fixture.mockResult, results, status = 200, error = "Mock constraint failure" } = {}
) {
  const requests = [];
  const unexpectedRequests = [];
  const url = `${API_BASE}/${fixture.endpoint}`;

  await page.route(`${API_BASE}/**`, async (route) => {
    const request = route.request();

    if (request.url() !== url) {
      unexpectedRequests.push({
        url: request.url(),
        method: request.method(),
        body: request.postDataJSON(),
      });
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: `Unexpected API request: ${request.url()}` }),
      });
      return;
    }

    requests.push({
      url: request.url(),
      method: request.method(),
      body: request.postDataJSON(),
    });

    const successful = status >= 200 && status < 300;
    const responseResult = results?.[requests.length - 1] ?? result;
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(successful ? { result: responseResult } : { error }),
    });
  });

  return { requests, unexpectedRequests, url };
}
