// Shared types for the Magic Review System

export interface Location {
  id: string;
  organization_id: string;
  slug: string;
  name: string;
  city: string | null;
  google_place_id: string | null;
  google_review_url: string | null;
  business_blurb: string | null;
  products: string[] | null;
  keywords: string[] | null;
  positive_threshold: number;
  brand_primary: string | null;
  active: boolean;
}

export type PathTaken = 'google' | 'private' | 'none';

export interface ReviewPromptsResponse {
  // Talking points that help the customer write THEIR OWN genuine review.
  // We never return a ready-to-paste fabricated review.
  intro: string;
  prompts: string[];
}

export interface FeedbackPayload {
  slug: string;
  rating: number;
  message: string;
  contact?: string;
  reviewEventId?: string;
}
