import { RouteLoading } from "@/components/meridian/route-loading";
import dynamicImport from "next/dynamic";

const MeridianRoot = dynamicImport(() => import("@/components/meridian/meridian-root"), {
  loading: RouteLoading,
});

export default function Page() {
  return <MeridianRoot />;
}
