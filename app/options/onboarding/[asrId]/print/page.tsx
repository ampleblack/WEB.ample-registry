import { OnboardingPrintClient } from "../../../../components/OnboardingPrintClient";

export const instant = false;

export default async function OnboardingPrintPage({
  params,
}: {
  params: Promise<{ asrId: string }>;
}) {
  const { asrId } = await params;
  return <OnboardingPrintClient asrId={asrId} />;
}
