import { redirect } from "next/navigation";

// Resolve old bookmarks on the server before the retired client starts a search.
export default function RetiredInformationLayout() {
  redirect("/official-search");
}
