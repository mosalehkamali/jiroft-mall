import { notFound } from "next/navigation";
import BrochureEditor from "@/components/admin/brochure/BrochureEditor";
import { audiencePageBySlug } from "base/utils/targetAudience";

export const metadata = { title: "بروشور صفحه مخاطب | پنل مدیریت" };

export default async function AudienceBrochurePage({ params }) {
  const { slug } = await params;
  if (!audiencePageBySlug(slug)) notFound();
  return <BrochureEditor owner="audience" ownerId={slug} />;
}
