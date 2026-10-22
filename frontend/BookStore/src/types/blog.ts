import type { StaticImageData } from "next/image";

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string[];
  author: string;
  date: string;
  readMinutes: number;
  /** Background gradient for the illustration placeholder. */
  tone: string;
  image?: StaticImageData;
}
