import { NextResponse } from "next/server";
import { classifyLetterboxdUrl } from "@reelstory/profile-import";
import { shareTargetInput } from "@/lib/smart-field";

export function GET(request: Request) {
  const url = new URL(request.url);
  const shared = shareTargetInput(url.search);
  const target = new URL("/", url.origin);

  if (!shared) {
    target.searchParams.set("shareNotice", "empty");
    return NextResponse.redirect(target);
  }

  const classification = classifyLetterboxdUrl(shared);

  switch (classification.kind) {
    case "profile":
    case "review":
    case "diary":
    case "film":
      target.searchParams.set("share", shared);
      break;
    case "short-link":
      target.searchParams.set("shareNotice", "short-link");
      break;
    case "hostile":
      target.searchParams.set("shareNotice", "hostile");
      break;
    default:
      target.searchParams.set("shareNotice", "invalid");
  }

  return NextResponse.redirect(target);
}
