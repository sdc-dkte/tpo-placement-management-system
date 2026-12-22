
import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Search,
  Users,
  MessageSquare,
  CheckCircle2,
  ArrowRight,
  Lightbulb,
  Target,
  AlertCircle,
} from 'lucide-react';

const placementSteps = [
  {
    number: '01',
    title: 'Complete Your Profile',
    description:
      'Check your academic details, personal information, CGPA and backlog information in your student dashboard.',
    icon: ClipboardCheck,
  },
  {
    number: '02',
    title: 'Explore Placement Drives',
    description:
      'Regularly check the placement noticeboard for upcoming companies, job roles, packages and eligibility status.',
    icon: Search,
  },
  {
    number: '03',
    title: 'Prepare Your Resume',
    description:
      'Maintain an updated, professional resume highlighting your education, technical skills, projects and achievements.',
    icon: FileText,
  },
  {
    number: '04',
    title: 'Prepare for Assessments',
    description:
      'Practice aptitude, logical reasoning, programming fundamentals and subject-related technical questions.',
    icon: BookOpen,
  },
  {
    number: '05',
    title: 'Attend Recruitment Rounds',
    description:
      'Follow the schedule and instructions shared by the placement team for tests, interviews and other selection rounds.',
    icon: Users,
  },
  {
    number: '06',
    title: 'Follow Placement Updates',
    description:
      'Keep checking official announcements and communicate with the placement team whenever clarification is required.',
    icon: CheckCircle2,
  },
];

const preparationAreas = [
  {
    title: 'Technical Preparation',
    icon: GraduationCap,
    points: [
      'Revise programming fundamentals and data structures.',
      'Understand object-oriented programming concepts.',
      'Practice SQL and database fundamentals.',
      'Prepare to explain your academic and personal projects.',
    ],
  },
  {
    title: 'Aptitude Preparation',
    icon: Target,
    points: [
      'Practice quantitative aptitude regularly.',
      'Improve logical reasoning and analytical thinking.',
      'Work on verbal ability and reading comprehension.',
      'Practice solving questions within time limits.',
    ],
  },
  {
    title: 'Interview Preparation',
    icon: MessageSquare,
    points: [
      'Prepare a clear self-introduction.',
      'Be ready to discuss your skills and projects.',
      'Practice explaining your problem-solving approach.',
      'Communicate confidently and professionally.',
    ],
  },
  {
    title: 'Professional Readiness',
    icon: BriefcaseBusiness,
    points: [
      'Keep your resume updated.',
      'Use a professional email address.',
      'Maintain punctuality during recruitment activities.',
      'Follow company-specific instructions.',
    ],
  },
];

const reminders = [
  'Keep your student profile information accurate and updated.',
  'Check your eligibility status and drive instructions for upcoming campus drives.',
  'Read the recruitment instructions carefully.',
  'Keep your resume and relevant documents ready.',
  'Attend scheduled assessments and interviews on time.',
  'Contact the placement team if you notice incorrect academic information.',
];

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
        {eyebrow}
      </p>

      <h2 className="mt-2 text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
        {title}
      </h2>

      {description && (
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
          {description}
        </p>
      )}
    </div>
  );
}

function PlacementStep({ step }) {
  const Icon = step.icon;

  return (
    <article className="flex gap-4 rounded-xl border border-gray-100 bg-white p-4 transition hover:border-amber-200 hover:shadow-sm sm:p-5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
        <Icon size={21} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wider text-amber-700">
            STEP {step.number}
          </span>

          <h3 className="text-sm font-bold text-gray-900">
            {step.title}
          </h3>
        </div>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          {step.description}
        </p>
      </div>
    </article>
  );
}

function PreparationCard({ item }) {
  const Icon = item.icon;

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-700">
          <Icon size={20} aria-hidden="true" />
        </div>

        <h3 className="font-bold text-gray-900">{item.title}</h3>
      </div>

      <ul className="mt-5 space-y-3">
        {item.points.map((point) => (
          <li
            key={point}
            className="flex gap-2.5 text-sm leading-5 text-gray-600"
          >
            <CheckCircle2
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-emerald-600"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function StudentGuidePage() {
  return (
    <div className="space-y-10">

        {/* Hero */}
        <section
          aria-labelledby="guide-heading"
          className="relative overflow-hidden rounded-3xl bg-gray-950 px-6 py-9 text-white sm:px-10 sm:py-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[35px] border-white/[0.04]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-28 h-64 w-64 rounded-full border-[30px] border-amber-400/[0.08]"
          />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
              <BookOpen size={14} aria-hidden="true" />
              STUDENT RESOURCE CENTER
            </div>

            <h1
              id="guide-heading"
              className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl"
            >
              Your Guide to
              <span className="block text-amber-300">
                Placement Readiness.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-gray-300 sm:text-base">
              Everything you need to understand the campus placement journey,
              prepare for recruitment opportunities and stay informed
              throughout the process.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/portal/drives"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FECC00] px-5 py-3 text-sm font-bold text-gray-950 transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950"
              >
                Explore Placement Drives
                <ArrowRight size={16} aria-hidden="true" />
              </Link>

              <Link
                to="/portal/dossier"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                View My Dashboard
              </Link>
            </div>
          </div>
        </section>

        {/* Placement journey */}
        <section aria-labelledby="journey-heading">
          <SectionHeading
            eyebrow="Getting started"
            title="Understand Your Placement Journey"
            description="Follow these stages to stay organized and prepare yourself for recruitment opportunities."
          />

          <h2 id="journey-heading" className="sr-only">
            Placement journey steps
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {placementSteps.map((step) => (
              <PlacementStep key={step.number} step={step} />
            ))}
          </div>
        </section>

        {/* Preparation */}
        <section aria-label="Placement preparation areas">
          <SectionHeading
            eyebrow="Build your skills"
            title="How to Prepare"
            description="Focus on these important areas to improve your confidence and recruitment readiness."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            {preparationAreas.map((item) => (
              <PreparationCard key={item.title} item={item} />
            ))}
          </div>
        </section>

        {/* Resume */}
        <section
          aria-labelledby="resume-heading"
          className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
        >
          <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <FileText size={22} aria-hidden="true" />
              </div>

              <h2
                id="resume-heading"
                className="mt-4 text-xl font-bold text-gray-900"
              >
                Keep Your Resume Ready
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-gray-500">
                Your resume should clearly present your education, technical
                skills, projects, internships and achievements. Review it
                before participating in recruitment activities.
              </p>
            </div>

            <Link
              to="/portal/dossier"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FECC00] px-5 py-3 text-sm font-bold text-gray-950 transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              Go to My Dashboard
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Reminders */}
        <section aria-label="Important student reminders">
          <SectionHeading
            eyebrow="Important reminders"
            title="Things Every Student Should Remember"
            description="A few simple habits can help you avoid missing important recruitment updates."
          />

          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
            <div className="grid gap-4 sm:grid-cols-2">
              {reminders.map((reminder) => (
                <div key={reminder} className="flex gap-3">
                  <CheckCircle2
                    size={19}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-emerald-600"
                  />

                  <p className="text-sm leading-6 text-gray-600">
                    {reminder}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Eligibility information */}
        <section
          aria-labelledby="eligibility-heading"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={22}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-amber-700"
            />

            <div>
              <h2
                id="eligibility-heading"
                className="font-bold text-gray-900"
              >
                Important: Placement Eligibility
              </h2>

              <p className="mt-2 text-sm leading-6 text-gray-700">
                Eligibility requirements may differ between companies and
                recruitment drives. Shortlists and eligibility statuses are
                managed centrally by the Training and Placement Office from
                verified academic records—this portal is a read-only
                noticeboard without manual self-application. Always refer to
                the official drive announcement and instructions provided by
                the TPO.
              </p>

              <Link
                to="/portal/drives"
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-800 hover:text-amber-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
              >
                Check Drive Eligibility
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Final note */}
        <section className="rounded-2xl bg-gray-900 px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-amber-300">
            <Lightbulb size={24} aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-xl font-bold">
            Your preparation starts today.
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-gray-400">
            Stay consistent, keep learning, and make the most of every
            opportunity.
          </p>
        </section>

        {/* Footer */}
        <footer className="border-t border-gray-200 pt-5 text-center">
          <p className="text-xs text-gray-400">
            DKTE Student Placement Portal · Student Resource Guide
          </p>

          <p className="mt-1 text-xs text-gray-400">
            Follow official TPO announcements for the latest instructions.
          </p>
        </footer>
    </div>
  );
}
