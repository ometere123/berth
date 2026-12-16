import { notFound } from 'next/navigation';
import WorkspaceConsole from '../../WorkspaceConsole';

const sections: Record<string, string> = {
  overview: 'Overview',
  workloads: 'Workloads',
  'profiling-lab': 'Profiling lab',
  'capacity-plan': 'Capacity plan',
  'scenario-lab': 'Scenario lab',
  'jobs-runs': 'Jobs & runs',
  providers: 'Providers',
  'demand-exchange': 'Demand exchange',
  evidence: 'Evidence',
  operations: 'Operations',
  'settings-permissions': 'Settings & permissions',
};

export default async function WorkspaceSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const initialSection = sections[section];
  if (!initialSection) notFound();
  return <WorkspaceConsole initialSection={initialSection} />;
}
