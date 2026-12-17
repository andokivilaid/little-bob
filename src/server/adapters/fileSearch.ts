import { GoogleGenAI } from '@google/genai';
import { db } from '../store';

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 15000;

export interface FileSearchUploadResult {
  storeName: string;
  documentName?: string;
}

export class FileSearchAdapter {
  private client: GoogleGenAI | null;

  constructor(client?: GoogleGenAI | null) {
    this.client = client ?? null;
  }

  public isEnabled(): boolean {
    return !!process.env.GEMINI_API_KEY && process.env.NODE_ENV !== 'test';
  }

  private getClient(): GoogleGenAI {
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return this.client;
  }

  public async ensureStore(displayName = 'website-agent-rag'): Promise<string | null> {
    if (!this.isEnabled()) return null;

    try {
      const ai = this.getClient();
      const existingName = db.getFileSearchStoreName();

      if (existingName) {
        try {
          const verified = await ai.fileSearchStores.get({ name: existingName });
          if (verified?.name) {
            return verified.name;
          }
        } catch (err) {
          // If the persisted store no longer exists, recreate it below
          console.warn('[FileSearchAdapter] Existing store verification failed, creating new store:', err);
        }
      }

      const created = await ai.fileSearchStores.create({
        config: { displayName },
      });

      if (created?.name) {
        db.setFileSearchStoreName(created.name);
        return created.name;
      }
      return null;
    } catch (err) {
      console.warn('[FileSearchAdapter] ensureStore failed:', err);
      return null;
    }
  }

  public async uploadContent(
    title: string,
    content: string | Buffer,
    mimeType: string
  ): Promise<FileSearchUploadResult | null> {
    if (!this.isEnabled()) return null;

    try {
      const storeName = await this.ensureStore();
      if (!storeName) return null;

      const ai = this.getClient();
      const blobPart: BlobPart =
        typeof content === 'string' ? content : new Uint8Array(content);
      const file = new Blob([blobPart], { type: mimeType });

      let operation = await ai.fileSearchStores.uploadToFileSearchStore({
        fileSearchStoreName: storeName,
        file,
        config: {
          displayName: title,
          mimeType,
        },
      });

      const deadline = Date.now() + POLL_TIMEOUT_MS;
      while (operation && !operation.done && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        operation = await ai.operations.get({ operation });
      }

      return {
        storeName,
        documentName: operation?.response?.documentName,
      };
    } catch (err) {
      console.warn('[FileSearchAdapter] uploadContent failed:', err);
      return null;
    }
  }

  public async deleteDocument(documentName: string): Promise<boolean> {
    if (!this.isEnabled() || !documentName) return false;

    try {
      const ai = this.getClient();
      await ai.fileSearchStores.documents.delete({ name: documentName });
      return true;
    } catch (err) {
      console.warn('[FileSearchAdapter] deleteDocument failed:', err);
      return false;
    }
  }
}
