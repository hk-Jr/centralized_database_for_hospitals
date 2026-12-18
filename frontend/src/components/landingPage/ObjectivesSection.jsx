import React from 'react';
import {
  ActivityIcon,
  DatabaseIcon,
  FileTextIcon,
  NetworkIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '../icons/Icons';

const OBJECTIVES = [
  {
    id: '01',
    icon: DatabaseIcon,
    title: 'Centralize Hospital Information',
    description: 'Unify hospital registries, physician credentials, and appointments in one PostgreSQL repository.',
  },
  {
    id: '02',
    icon: ShieldCheckIcon,
    title: 'Safeguard Patient Privacy',
    description: 'Enforce Row Level Security, Google OAuth verification, and signed httpOnly session tokens.',
  },
  {
    id: '03',
    icon: StethoscopeIcon,
    title: 'Explicit Treatment Linkage',
    description: 'Grant doctors access to cross-hospital history and test reports through accepted appointments and specialist referrals.',
  },
  {
    id: '04',
    icon: ActivityIcon,
    title: 'Instant Clinical Context',
    description: 'Surface previous hospitals, diagnoses, tablets/prescriptions, and referrals in a calm chronological timeline.',
  },
  {
    id: '05',
    icon: FileTextIcon,
    title: 'Zero Redundant Evaluations',
    description: 'Eliminate duplicate lab tests by sharing verified diagnostic reports and consultation outcomes across clinics.',
  },
  {
    id: '06',
    icon: NetworkIcon,
    title: 'Centralized Hospital Federation',
    description: 'Support centralized admin onboarding, multi-hospital doctor scheduling, and token-numbered patient queues.',
  },
];

export default function ObjectivesSection() {
  return (
    <section id="objectives" className="section section-tinted">
      <div className="container">
        <div className="section-header text-center">
          <span className="section-eyebrow">Strategic Blueprint</span>
          <h2 className="section-title">Core architectural objectives</h2>
          <p className="section-subtitle">
            Every layer is built to balance fast clinical decision-making with strict patient confidentiality.
          </p>
        </div>

        <div className="objectives-grid">
          {OBJECTIVES.map((obj) => {
            const Icon = obj.icon;
            return (
              <div key={obj.id} className="objective-card">
                <div className="objective-card-top">
                  <span className="objective-icon-box">
                    <Icon size={20} />
                  </span>
                  <span className="objective-num font-mono-tag">{obj.id}</span>
                </div>
                <h3>{obj.title}</h3>
                <p>{obj.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
