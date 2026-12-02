import { notFound } from "next/navigation";
import BrochurePreview from "@/components/admin/brochure/BrochurePreview";
import { audiencePageBySlug } from "base/utils/targetAudience";

export const metadata = { title: "پیش‌نمایش بروشور صفحه مخاطب | پنل مدیریت" };

export default async function AudienceBrochurePreviewPage({ params }) {
  const { slug } = await params;
  if (!audiencePageBySlug(slug)) notFound();
  return <BrochurePreview owner="audience" ownerId={slug} />;
}
