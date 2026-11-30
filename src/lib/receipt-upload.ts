export interface UploadedAttachment {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Uploads a compressed WebP receipt blob directly to R2 via presigned URL,
 * falling back to the server multipart upload endpoint if direct R2 fails.
 */
export async function uploadReceiptAttachment(
  orgId: string,
  logId: string,
  blob: Blob,
  fiscalYear: number,
  fiscalMonth: number
): Promise<UploadedAttachment | null> {
  const fileName = `receipt_${logId}.webp`;

  try {
    const presignRes = await fetch(`/api/v1/orgs/${orgId}/uploads/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName,
        mimeType: "image/webp",
        sizeBytes: blob.size,
        fiscalYear,
        fiscalMonth,
      }),
    });

    if (presignRes.ok) {
      const { data: presignData } = await presignRes.json();
      try {
        const r2Res = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": "image/webp" },
          body: blob,
        });
        if (r2Res.ok) {
          return {
            key: presignData.key,
            url: presignData.publicUrl,
            mimeType: "image/webp",
            sizeBytes: blob.size,
          };
        }
      } catch (r2Err) {
        console.warn("Direct R2 upload fallback to server:", r2Err);
      }
    }

    const formData = new FormData();
    formData.append("file", blob, fileName);
    formData.append("fiscalYear", String(fiscalYear));
    formData.append("fiscalMonth", String(fiscalMonth));

    const fallbackRes = await fetch(`/api/v1/orgs/${orgId}/uploads`, {
      method: "POST",
      body: formData,
    });

    if (fallbackRes.ok) {
      const { data: fallbackData } = await fallbackRes.json();
      return {
        key: fallbackData.key,
        url: fallbackData.url,
        mimeType: "image/webp",
        sizeBytes: blob.size,
      };
    }
  } catch (err) {
    console.error("Receipt upload failed:", err);
  }

  return null;
}
