export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  topic: string;
  author: string;
  date: string;
  readMinutes: number;
  /** Background gradient for the illustration placeholder when there is no cover. */
  tone: string;
  imageUrl?: string;
}

export interface BlogPostDetail extends BlogPost {
  /** Article body as HTML, authored in the admin site. */
  contentHtml: string;
  tags: string[];
}
