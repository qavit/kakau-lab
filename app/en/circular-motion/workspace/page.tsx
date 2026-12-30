import { redirect } from "next/navigation";

/** The workspace candidate URL now lives at the model's main route. */
export default function Page() {
  redirect("/en/circular-motion");
}
