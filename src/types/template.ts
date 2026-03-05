/** A reusable session template */
export interface SessionTemplate {
  id: string;
  name: string;
  prompt: string;
  description: string;
  color: string | null;
  createdAt: number;
  updatedAt: number;
  launchCount: number;
}
