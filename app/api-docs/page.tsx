import { withDbContextScope } from "@/lib/db-context";
import { requirePageSession } from "@/lib/page-guard";
import SwaggerView from "./swagger-view";

export default withDbContextScope(async function ApiDocsPage() {
  // The spec documents internal endpoint shapes; keep the page behind the
  // same sign-in wall as the API it describes.
  await requirePageSession();
  return <SwaggerView />;
});
