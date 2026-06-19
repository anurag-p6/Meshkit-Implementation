import { getIpfsSettings, getSettings, normalizeMeshkitServerUrl } from "../utils/settings";
import { SavedInvoice } from "./local-template-service";

export interface IpfsPinResponse {
  IpfsHash: string;
  PinSize: number;
  Timestamp: string;
}

/** @deprecated Use IpfsPinResponse */
export type PinataPinResponse = IpfsPinResponse;

function resolveServerUrl(override?: string): string {
  if (override !== undefined) {
    return normalizeMeshkitServerUrl(override);
  }
  const settings = getSettings();
  const legacy = settings.ipfsKuboApiUrl?.trim();
  const raw =
    settings.ipfsMeshkitServerUrl?.trim() ||
    (legacy && !legacy.includes(":5001") ? legacy : "");
  return normalizeMeshkitServerUrl(raw);
}

function cleanCid(cid: string): string {
  let cleaned = cid.trim();
  if (cleaned.includes("/ipfs/")) {
    cleaned = cleaned.split("/ipfs/")[1];
  }
  cleaned = cleaned.split("?")[0].replace(/\/+$/, "");
  if (!cleaned) {
    throw new Error("Invalid CID");
  }
  return cleaned;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    return data.error || data.message || `HTTP error ${response.status}`;
  } catch {
    return `HTTP error ${response.status}`;
  }
}

// Talks to server/ipfs-server.js — not Kubo RPC directly.
export const ipfsService = {
  async testConnection(meshkitServerUrl?: string): Promise<boolean> {
    try {
      const base = resolveServerUrl(meshkitServerUrl);
      const response = await fetch(`${base}/health`);
      if (!response.ok) {
        throw new Error(await parseError(response));
      }
      const data = await response.json();
      return data.ok === true;
    } catch (error) {
      console.error("IPFS connection test failed:", error);
      throw error;
    }
  },

  async pinToIpfs(invoice: SavedInvoice): Promise<IpfsPinResponse> {
    try {
      const base = resolveServerUrl();
      const response = await fetch(`${base}/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invoice),
      });

      if (!response.ok) {
        throw new Error(await parseError(response));
      }

      return await response.json();
    } catch (error) {
      console.error("IPFS upload failed:", error);
      throw error;
    }
  },

  async fetchFromIpfs(cid: string): Promise<SavedInvoice> {
    const cleanedCid = cleanCid(cid);

    try {
      const base = resolveServerUrl();
      const response = await fetch(`${base}/retrieve/${encodeURIComponent(cleanedCid)}`);

      if (!response.ok) {
        throw new Error(await parseError(response));
      }

      const invoiceData = await response.json();
      if (!invoiceData || typeof invoiceData !== "object" || !invoiceData.content) {
        throw new Error("Retrieved JSON is not a valid invoice file.");
      }
      return invoiceData as SavedInvoice;
    } catch (meshkitError) {
      // Gateway is the fallback when ipfs-server isn't reachable.
      console.warn("Meshkit retrieve failed, trying gateway:", meshkitError);
    }

    try {
      const stored = getIpfsSettings();
      let gateway = stored.ipfsGatewayUrl.trim();
      if (!gateway.endsWith("/")) {
        gateway += "/";
      }

      const url = `${gateway}${cleanedCid}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Failed to fetch from gateway. HTTP error ${response.status}`);
      }

      const invoiceData = await response.json();
      if (!invoiceData || typeof invoiceData !== "object" || !invoiceData.content) {
        throw new Error("Retrieved JSON is not a valid invoice file.");
      }

      return invoiceData as SavedInvoice;
    } catch (error) {
      console.error("IPFS fetch failed:", error);
      throw error;
    }
  },
};
