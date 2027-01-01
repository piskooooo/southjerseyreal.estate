export type ContentBlock = {
  tag: string;
  text: string;
  href?: string;
  accessed?: string;
  type?: string;
  placeholder?: string;
};

export type ImageAsset = {
  src: string;
  alt: string;
  credit?: string;
  sourceUrl?: string;
  license?: string;
  licenseUrl?: string;
  storagePath?: string;
  thumbnail?: string;
  thumbnailPath?: string;
};

export type PageSection = {
  id: string;
  kind?: "hero" | "profile" | "intro" | "town" | "support" | "action" | "promo" | "standard";
  blocks: ContentBlock[];
  images: ImageAsset[];
};

export type CommunityMasterPlan = Readonly<{ label: string; url: string; pageUrl?: string }>;
export type CountyMasterPlans = Readonly<Partial<Record<string, CommunityMasterPlan>>>;
export type CommunityMasterPlans = Readonly<Partial<Record<string, CountyMasterPlans>>>;

export type SitePage = {
  path: string;
  title: string;
  sections: PageSection[];
};
