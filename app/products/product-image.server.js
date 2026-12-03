export async function stageProductImage(admin, file) {
  const response = await admin.graphql(
    `#graphql
    mutation StageProductImage($input: [StagedUploadInput!]!) {
      stagedUploadsCreate(input: $input) {
        stagedTargets { url resourceUrl parameters { name value } }
        userErrors { message }
      }
    }`,
    {
      variables: {
        input: [
          {
            resource: "IMAGE",
            filename: file.name,
            mimeType: file.type,
            fileSize: String(file.size),
            httpMethod: "POST",
          },
        ],
      },
    },
  );
  const result = await response.json();
  const payload = result.data?.stagedUploadsCreate;
  const target = payload?.stagedTargets?.[0];
  if (
    !response.ok ||
    result.errors?.length ||
    payload?.userErrors?.length ||
    !target?.url ||
    !target.resourceUrl
  ) {
    throw new Error("Shopify did not provide an image upload target.");
  }

  const upload = new FormData();
  for (const { name, value } of target.parameters) upload.append(name, value);
  upload.append("file", file);
  const uploaded = await fetch(target.url, {
    method: "POST",
    body: upload,
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!uploaded.ok) throw new Error("Shopify did not accept the image upload.");
  return target.resourceUrl;
}
