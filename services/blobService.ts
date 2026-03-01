/**
 * Service to interact with Vercel Blob via our backend API
 */
export const blobService = {
  /**
   * Uploads content to Vercel Blob
   * @param filename The path/name of the file in the blob storage
   * @param content The string content to upload
   * @returns The URL of the uploaded blob
   */
  upload: async (filename: string, content: string): Promise<string> => {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ filename, content }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to upload to blob');
    }

    const data = await response.json();
    return data.url;
  }
};
