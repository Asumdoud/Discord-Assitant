export async function postCertification(url, secret, certification) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret, ...certification }),
  });
  if (!response.ok) {
    throw new Error(`Apps Script request failed with status ${response.status}`);
  }
  return response.json();
}

export async function editOriginalResponse(applicationId, interactionToken, content) {
  const response = await fetch(
    `https://discord.com/api/v10/webhooks/${encodeURIComponent(applicationId)}/${encodeURIComponent(interactionToken)}/messages/@original`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content }),
    },
  );
  if (!response.ok) {
    throw new Error(`Discord follow-up failed with status ${response.status}`);
  }
}
