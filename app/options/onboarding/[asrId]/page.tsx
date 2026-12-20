import { OnboardingAsrClient } from "../../../components/OnboardingAsrClient";

export const instant = false;

export default async function OnboardingAsrPage({
  params,
}: {
  params: Promise<{ asrId: string }>;
}) {
  const { asrId } = await params;
  return <OnboardingAsrClient asrId={asrId} />;
}
