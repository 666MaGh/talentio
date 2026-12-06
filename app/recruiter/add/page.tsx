import { redirect } from "next/navigation";

export default function AddListingPage(): never {
  redirect("/recruiter?add=1");
}
