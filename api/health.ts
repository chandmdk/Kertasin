interface VercelLikeRequest {
  method?: string;
}

interface VercelLikeResponse {
  status(code: number): VercelLikeResponse;
  json(payload: unknown): void;
}

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse): void {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  res.status(200).json({ status: 'ok' });
}
