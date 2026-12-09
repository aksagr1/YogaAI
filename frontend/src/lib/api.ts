import type {
  AsanaItem,
  BiomarkerInput,
  ChatRequest,
  ChatResponse,
  FoodPrescriptionRequest,
  FoodPrescriptionResponse,
  PrescriptionRequest,
  PrescriptionResponse,
} from '../types/yoga';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export async function generatePrescription(
  payload: PrescriptionRequest
): Promise<PrescriptionResponse> {
  const response = await fetch(`${API_BASE}/api/v1/prescriptions/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || `Request failed with status ${response.status}`);
  }
  return response.json() as Promise<PrescriptionResponse>;
}

export async function parseLabPdf(
  file: File
): Promise<{ biomarkers: BiomarkerInput; matched_fields: string[]; extraction_mode?: string }> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE}/api/v1/biomarkers/parse-pdf`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || 'Failed to parse lab report');
  }
  return response.json() as Promise<{
    biomarkers: BiomarkerInput;
    matched_fields: string[];
    extraction_mode?: string;
  }>;
}

export async function fetchAsanas(category?: string): Promise<AsanaItem[]> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  const response = await fetch(`${API_BASE}/api/v1/asanas${qs}`);
  if (!response.ok) {
    throw new Error('Failed to load Asana library');
  }
  return response.json() as Promise<AsanaItem[]>;
}

export async function prescribeFood(
  payload: FoodPrescriptionRequest
): Promise<FoodPrescriptionResponse> {
  const response = await fetch(`${API_BASE}/api/v1/food/prescribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || 'Failed to generate FoodAI prescription');
  }
  return response.json() as Promise<FoodPrescriptionResponse>;
}

export async function askWellnessChat(
  payload: ChatRequest,
  attachment?: File | null
): Promise<ChatResponse> {
  let response: Response;
  if (attachment) {
    const formData = new FormData();
    formData.append('payload_json', JSON.stringify(payload));
    formData.append('file', attachment);
    response = await fetch(`${API_BASE}/api/v1/chat/ask-multimodal`, {
      method: 'POST',
      body: formData,
    });
  } else {
    response = await fetch(`${API_BASE}/api/v1/chat/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText || 'Failed to get response from YogaAI assistant');
  }
  return response.json() as Promise<ChatResponse>;
}
