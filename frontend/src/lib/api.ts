// API Client for Webinar-Flow backend
import Notify from 'simple-notify';

export interface WebinarListItem {
  id: number;
  title: string;
  episode_number?: string;
  campaign_status: 'draft' | 'staged' | 'sent';
  current_stage: 'upload' | 'clarify' | 'workspace' | 'publish';
  updated_at: string;
}

export interface QuoteItem {
  quote: string;
  verbatim: boolean;
  score: number;
  start_time?: string;
  end_time?: string;
  // Custom user typography & edits
  custom_quote?: string;
  font_size?: number;
  text_align?: 'left' | 'center' | 'right';
  font_weight?: string;
  font_style?: string;
  font_family?: string;
  line_height?: number;
  custom_episode?: string;
  custom_series?: string;
  custom_title?: string;
  episode_font_size?: number;
  title_font_size?: number;
}

export interface VideoRecommendation {
  title: string;
  hook: string;
  timestamps?: string;
  start_time?: string;
  end_time?: string;
  narrative_arc?: string;
  action_point?: string;
  editing_tips?: string;
  target_takeaway?: string;
  visual_hook?: string;
}

export interface WebinarDetail {
  id: number;
  title: string;
  transcript_text?: string;
  big_idea?: string;
  action_focus?: string;
  clarification_answers?: string[];
  questions?: string[];
  sign_off_name?: string;
  episode_number?: string;
  google_meet_link?: string;
  episode_date_time?: string;
  email_subject?: string;
  email_body_markdown?: string;
  template_id?: number | null;
  list_ids?: number[];
  campaign_id?: number | null;
  campaign_status?: 'draft' | 'staged' | 'sent';
  quotes?: QuoteItem[];
  video_recommendations?: VideoRecommendation[];
  current_stage?: 'upload' | 'clarify' | 'workspace' | 'publish';
  updated_at?: string;
  context_clues?: string;
  action_focus_suggestion?: string;
}

export interface SubscriberList {
  id: number;
  name: string;
  type: string;
}

export interface EmailTemplate {
  id: number;
  name: string;
  type: string;
  body?: string;
}

export function showToast(status: 'success' | 'error' | 'warning' | 'info', title: string, text: string) {
  new Notify({
    status,
    title,
    text,
    effect: 'fade',
    speed: 300,
    autoclose: true,
    autotimeout: 4000,
    position: 'right top'
  });
}

// REST API calls
export const api = {
  async checkHealth() {
    const res = await fetch('/api/health');
    return res.json();
  },

  async getLists(): Promise<SubscriberList[]> {
    const res = await fetch('/api/lists');
    if (!res.ok) throw new Error('Failed to fetch subscriber lists.');
    const data = await res.json();
    return data.lists || [];
  },

  async getTemplates(): Promise<EmailTemplate[]> {
    const res = await fetch('/api/templates');
    if (!res.ok) throw new Error('Failed to fetch templates.');
    const data = await res.json();
    return data.templates || [];
  },

  async getTemplateDetail(id: number): Promise<EmailTemplate> {
    const res = await fetch(`/api/templates/${id}`);
    if (!res.ok) throw new Error('Failed to fetch template detail.');
    const data = await res.json();
    return data.template;
  },

  async getWebinars(): Promise<WebinarListItem[]> {
    const res = await fetch('/api/webinars');
    if (!res.ok) throw new Error('Failed to fetch webinars.');
    const data = await res.json();
    return data.webinars || [];
  },

  async getWebinar(id: number): Promise<WebinarDetail> {
    const res = await fetch(`/api/webinars/${id}`);
    if (!res.ok) throw new Error('Failed to fetch webinar.');
    return res.json();
  },

  async updateWebinar(id: number, updates: Partial<WebinarDetail>): Promise<boolean> {
    const res = await fetch(`/api/webinars/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error('Failed to update webinar.');
    const data = await res.json();
    return data.success;
  },

  async deleteWebinar(id: number): Promise<boolean> {
    const res = await fetch(`/api/webinars/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete webinar.');
    const data = await res.json();
    return data.success;
  },

  async uploadTranscript(formData: FormData) {
    const res = await fetch('/api/webinars/upload', {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Transcript upload and analysis failed.');
    }
    return res.json();
  },

  async generateCampaign(payload: {
    webinar_id: number;
    big_idea: string;
    action_focus: string;
    clarification_answers: string[];
    sign_off_name: string;
    episode_number: string;
    google_meet_link: string;
    episode_date_time: string;
  }) {
    const res = await fetch('/api/webinars/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Campaign generation failed.');
    }
    return res.json();
  },

  async regenerateQuotes(webinarId: number): Promise<QuoteItem[]> {
    const res = await fetch(`/api/webinars/${webinarId}/regenerate-quotes`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error('Quotes regeneration failed.');
    const data = await res.json();
    return data.candidate_quotes || [];
  },

  async regenerateVideos(webinarId: number): Promise<VideoRecommendation[]> {
    const res = await fetch(`/api/webinars/${webinarId}/regenerate-videos`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error('Videos regeneration failed.');
    const data = await res.json();
    return data.video_recommendations || [];
  },

  async stageCampaign(payload: {
    webinar_id: number;
    subject: string;
    body_markdown: string;
    template_id: number;
    list_ids: number[];
  }) {
    const res = await fetch('/api/campaigns/stage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to stage campaign.');
    }
    return res.json();
  },

  async updateCampaign(campaignId: number, payload: {
    webinar_id: number;
    subject: string;
    body_markdown: string;
    template_id: number;
    list_ids: number[];
  }) {
    const res = await fetch(`/api/campaigns/${campaignId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to update campaign.');
    }
    return res.json();
  },

  async sendTestEmail(campaignId: number, email: string) {
    const res = await fetch(`/api/campaigns/${campaignId}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to send test email.');
    }
    return res.json();
  },

  async sendCampaignNow(campaignId: number, webinarId: number) {
    const res = await fetch(`/api/campaigns/${campaignId}/send?webinar_id=${webinarId}`, {
      method: 'POST'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to send campaign.');
    }
    return res.json();
  }
};
