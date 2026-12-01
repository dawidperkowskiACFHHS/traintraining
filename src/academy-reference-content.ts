/** User-supplied Horizon documentation snapshots, received 2026-11-30. */
export const HORIZON_RECEIVED = '2026-11-30';
export const HORIZON_GUIDES = [
  {
    id: 'iccm',
    title: 'Integrated Care and Case Management',
    short: 'ICCM',
    purpose: 'Assessments, Care Plans, Case Notes and Case Reviews for a child in ORR care.',
    boundary:
      'The Child Profile is the main entry point. ORRbit is the connected collection of tools; Portal is being replaced one workflow at a time.',
    source: 'ICCM supplied Overview PDF · pp. 1–2, 19–21; individual tickets cite their procedure pages',
    url: 'https://horizon.acf.gov/workspace/documentation/product/ICCM/single-page-view',
  },
  {
    id: 'identification',
    title: 'Sponsor Identification',
    short: 'ICC · Sponsor Identification',
    purpose:
      'DPO works potential sponsor leads, creates or links sponsorship records, and hands eligible cases to DSA.',
    boundary:
      'Lead, sponsorship record and sponsor case are distinct. This placement/intake workflow is separate from ICCM care documentation.',
    source: 'Sponsor Identification supplied Overview PDF · pp. 1–2, 4–7',
    url: 'https://horizon.acf.gov/workspace/documentation/',
  },
  {
    id: 'vetting',
    title: 'Sponsor Vetting Tool',
    short: 'SVT',
    purpose: 'DSA evaluates potential sponsors and records the assessment and recommendation.',
    boundary:
      'Supervisors assign work. An existing Home Study Referral can be opened from the assessment; the guide warns against creating another merely to change its reason.',
    source: 'SVT supplied Overview PDF · pp. 1, 6–8, 12, 14–15, 28',
    url: 'https://horizon.acf.gov/workspace/documentation/',
  },
  {
    id: 'privacy',
    title: 'K-Anonymity Library',
    short: 'Platform privacy toolkit',
    purpose:
      'Foundry tooling that reduces reidentification risk in shared datasets through suppression and generalization.',
    boundary:
      'This is a platform toolkit, not a referral destination. Its examples do not establish an ORR-wide k value or replace a privacy review.',
    source: 'K-Anonymity Library supplied Overview PDF · pp. 1–5',
    url: 'https://horizon.acf.gov/workspace/documentation/',
  },
] as const;
export const HORIZON_REFERRAL_NOTE =
  'The supplied November 17, 2026 release entry says DCA FFS can create, send and track Home Study Referrals in ICCM. Creating one automatically creates its corresponding Portal records. The supplied overview does not document the pilot’s exact Not sent/Pending states or notification evidence; those remain dated fictional exercise rules tied to the separate Home Study guide.';
