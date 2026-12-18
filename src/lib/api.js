export async function apiRequest(path, options = {}, accessToken = null) {
  const headers = new Headers(options.headers || {});
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
    });
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: {
        success: false,
        errorCode: 'NETWORK_ERROR',
        error:
          err instanceof Error
            ? `Network error: ${err.message}`
            : 'Unable to connect to the backend API server.',
      },
    };
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    data = { success: response.ok, raw: text };
  }

  return {
    ok: response.ok,
    status: response.status,
    data: data || {
      success: response.ok,
      error: response.ok ? undefined : `Request failed with status ${response.status}`,
    },
  };
}
