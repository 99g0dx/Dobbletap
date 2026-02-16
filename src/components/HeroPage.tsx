import React, { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Sparkles,
  Target,
  Zap,
  BarChart3,
  Shield,
  Users,
  TrendingUp,
  Globe,
  CheckCircle,
  Play,
  ChevronRight,
  Star,
} from "lucide-react";
import { GradientButton } from "./landing/GradientButton";
import { BentoFeature } from "./landing/BentoFeature";
import { CreatorCard } from "./landing/CreatorCard";
import { PaymentLogos } from "./landing/PaymentLogos";

const RealDashboard = lazy(() =>
  import("./landing/RealDashboard").then((m) => ({ default: m.RealDashboard }))
);

const LOGO_SRC = "/email/logo.png";

const SOCIAL_LINKS = [
  {
    name: "X",
    href: "#",
    icon: (cls: string) => (
      <svg className={cls} viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "#",
    icon: (cls: string) => (
      <svg className={cls} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "#",
    icon: (cls: string) => (
      <svg className={cls} viewBox="0 0 24 24" fill="currentColor">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
  },
];

export function HeroPage() {
  return (
    <div className="dark min-h-screen bg-[#000000] text-white">
      <div className="fixed inset-0 overflow-hidden pointer-events-none hidden sm:block">
        <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-[#FF0000]/[0.05] rounded-full blur-[140px]" />
        <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] bg-[#FF0000]/[0.08] rounded-full blur-[140px]" />
      </div>

      <nav className="relative z-50 border-b border-white/[0.06] sm:backdrop-blur-xl bg-[#000000] sm:bg-[#000000]/80">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-4 sm:py-5 flex items-center justify-between">
          <div className="flex items-center gap-6 lg:gap-12">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <img src={LOGO_SRC} alt="Dobble Tap" className="w-8 h-8 sm:w-10 sm:h-10" decoding="async" />
              <span className="text-lg sm:text-xl font-bold tracking-tight">
                Dobble Tap
              </span>
            </div>
            <div className="hidden lg:flex items-center gap-8 text-sm">
              <a
                href="#platform"
                className="text-white/55 hover:text-white transition-colors"
              >
                Platform
              </a>
              <a
                href="#creators"
                className="text-white/55 hover:text-white transition-colors"
              >
                For Creators
              </a>
              <a
                href="#brands"
                className="text-white/55 hover:text-white transition-colors"
              >
                For Brands
              </a>
              <a
                href="#pricing"
                className="text-white/55 hover:text-white transition-colors"
              >
                Pricing
              </a>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/login"
              className="text-sm text-white/75 hover:text-white transition-colors hidden sm:inline"
            >
              Sign In
            </Link>
            <Link to="/signup">
              <GradientButton>
                <span className="sm:hidden">Start</span>
                <span className="hidden sm:inline">Get Started</span>
                <ArrowRight className="w-4 h-4 ml-1.5 sm:ml-2 inline" />
              </GradientButton>
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative pt-10 sm:pt-24 pb-8 sm:pb-20 px-4 sm:px-8 overflow-hidden">
        <div className="max-w-[1400px] mx-auto">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <div className="lg:col-span-7 space-y-4 sm:space-y-8">
              <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/5 border border-white/10 sm:backdrop-blur-sm">
                <div className="w-2 h-2 rounded-full bg-[#FF0000] sm:animate-pulse" />
                <span className="text-xs sm:text-sm text-white/75 font-medium">
                  Trusted by 15,000+ African creators
                </span>
              </div>

              <h1 className="text-[2rem] sm:text-[3.5rem] lg:text-[4.5rem] font-bold leading-[1.1] tracking-tight">
                The creator economy,{" "}
                <span className="relative inline-block">
                  <span className="relative z-10 text-white">reimagined</span>
                  <div className="absolute bottom-1 sm:bottom-2 left-0 right-0 h-1 bg-[#FF0000]" />
                </span>
              </h1>

              <p className="text-sm sm:text-xl text-white/75 leading-relaxed max-w-2xl">
                Connect with premium brands, manage campaigns effortlessly, and
                receive secure payments. The infrastructure powering Africa&apos;s creator economy.
              </p>

              <div className="flex items-center gap-3 sm:gap-4">
                <Link to="/signup">
                  <GradientButton size="lg" className="justify-center">
                    Start as a Creator
                    <ArrowRight className="w-5 h-5 ml-2 inline" />
                  </GradientButton>
                </Link>
                <button
                  type="button"
                  className="hidden sm:flex group px-8 py-4 rounded-xl border border-white/15 hover:border-white/30 hover:bg-white/5 transition-all duration-300 items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors">
                    <Play className="w-4 h-4 text-white" fill="white" />
                  </div>
                  <span className="font-medium">Watch Demo</span>
                </button>
              </div>

              {/* Social proof — compact on mobile */}
              <div className="flex items-center gap-4 sm:gap-8 pt-1 sm:pt-6">
                <div className="flex -space-x-2 sm:-space-x-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="w-7 h-7 sm:w-11 sm:h-11 rounded-full border-2 border-[#000000] bg-white/10"
                    />
                  ))}
                  <div className="w-7 h-7 sm:w-11 sm:h-11 rounded-full border-2 border-[#000000] bg-[#111111] flex items-center justify-center">
                    <span className="text-[8px] sm:text-xs font-semibold text-white/75">
                      +15K
                    </span>
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-0.5 sm:gap-1 mb-0.5 sm:mb-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="w-3 h-3 sm:w-4 sm:h-4 text-white fill-white" />
                    ))}
                  </div>
                  <p className="text-[11px] sm:text-sm text-white/75">
                    4.9/5 from 2,400+ reviews
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 hidden sm:block">
              <div className="relative">
                <div className="absolute -inset-4 bg-[#FF0000]/[0.08] rounded-3xl blur-3xl" />
                <div className="relative transform lg:scale-105 lg:translate-x-8">
                  <Suspense fallback={null}>
                    <RealDashboard />
                  </Suspense>
                </div>
                <div className="absolute -bottom-6 -left-6 w-56 p-4 rounded-2xl bg-[#111111] backdrop-blur-xl border border-white/10 hidden lg:block">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-white/5">
                      <TrendingUp className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#FF0000]">
                        $2.5M+
                      </div>
                      <div className="text-xs text-white/55">
                        Paid to creators
                      </div>
                    </div>
                  </div>
                </div>
                <div className="absolute -top-6 -right-6 w-56 p-4 rounded-2xl bg-[#111111] backdrop-blur-xl border border-white/10 hidden lg:block">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-white/5">
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        500+ Brands
                      </div>
                      <div className="text-xs text-white/55">
                        Active partnerships
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="platform" className="relative py-10 sm:py-32 px-4 sm:px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-20">
            <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/5 border border-white/10 mb-3 sm:mb-6">
              <Sparkles className="w-4 h-4 text-[#FF0000]" />
              <span className="text-xs sm:text-sm text-white/75 font-medium">
                How It Works
              </span>
            </div>
            <h2 className="text-2xl sm:text-5xl font-bold mb-2 sm:mb-6 tracking-tight">
              From discovery to payout,{" "}
              <span className="text-white/55 sm:block">seamlessly simple</span>
            </h2>
          </div>

          {/* Mobile: compact numbered steps */}
          <div className="sm:hidden space-y-3 mb-0">
            {[
              { step: "1", title: "Build your profile", desc: "Showcase content & audience insights. Get verified." },
              { step: "2", title: "Receive campaign offers", desc: "Get matched with brands. Review terms upfront." },
              { step: "3", title: "Create and get paid", desc: "Submit content, track performance, get paid instantly." },
            ].map((item, i) => (
              <div key={i} className="flex gap-3 items-start bg-[#111111] rounded-xl border border-white/[0.06] p-4">
                <div className="w-8 h-8 rounded-lg bg-[#FF0000]/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-[#FF0000]">{item.step}</span>
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                  <p className="text-xs text-white/55 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop: full cards for Creators */}
          <div className="hidden sm:block mb-14 sm:mb-24">
            <div className="flex items-center gap-3 mb-8 sm:mb-12">
              <div className="p-2 rounded-lg bg-[#161616]">
                <Users className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-2xl font-semibold">For Creators</h3>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8">
              {[
                {
                  step: "01",
                  title: "Build your profile",
                  description:
                    "Showcase your content, audience insights, and past work. Get verified to unlock premium opportunities.",
                },
                {
                  step: "02",
                  title: "Receive campaign offers",
                  description:
                    "Get matched with brands that align with your niche. Review terms, deliverables, and payments upfront.",
                },
                {
                  step: "03",
                  title: "Create and get paid",
                  description:
                    "Submit content, track performance, and receive instant payments to your local bank account or mobile wallet.",
                },
              ].map((item, i) => (
                <div key={i} className="group relative">
                  <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 shadow-[0_0_30px_rgba(255,0,0,0.2)]" />
                  <div className="relative bg-[#111111] rounded-2xl border border-white/[0.06] p-6 sm:p-8 hover:border-white/10 transition-all duration-300">
                    <div className="text-4xl sm:text-6xl font-bold text-[#FF0000]/20 mb-4 sm:mb-6">
                      {item.step}
                    </div>
                    <h4 className="text-xl font-semibold text-white mb-3">
                      {item.title}
                    </h4>
                    <p className="text-white/75 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* For Brands — desktop only */}
          <div className="hidden sm:block">
            <div className="flex items-center gap-3 mb-8 sm:mb-12">
              <div className="p-2 rounded-lg bg-[#161616]">
                <Target className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-2xl font-semibold">For Brands & Agencies</h3>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8">
              {[
                {
                  step: "01",
                  title: "Launch your campaign",
                  description:
                    "Define objectives, budget, and target demographics. Our platform guides you through campaign setup.",
                },
                {
                  step: "02",
                  title: "AI-powered matching",
                  description:
                    "Get matched with verified creators whose audiences align with your brand. Review portfolios and metrics.",
                },
                {
                  step: "03",
                  title: "Track and optimize",
                  description:
                    "Monitor real-time performance, approve content, and scale successful campaigns with detailed analytics.",
                },
              ].map((item, i) => (
                <div key={i} className="group relative">
                  <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 shadow-[0_0_30px_rgba(255,0,0,0.2)]" />
                  <div className="relative bg-[#111111] rounded-2xl border border-white/[0.06] p-6 sm:p-8 hover:border-white/10 transition-all duration-300">
                    <div className="text-4xl sm:text-6xl font-bold text-[#FF0000]/20 mb-4 sm:mb-6">
                      {item.step}
                    </div>
                    <h4 className="text-xl font-semibold text-white mb-3">
                      {item.title}
                    </h4>
                    <p className="text-white/75 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative py-10 sm:py-32 px-4 sm:px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-20">
            <h2 className="text-2xl sm:text-5xl font-bold mb-2 sm:mb-6 tracking-tight">
              Everything you need
            </h2>
            <p className="text-sm sm:text-xl text-white/75">
              Built for the modern creator economy
            </p>
          </div>

          {/* Mobile: compact icon list */}
          <div className="sm:hidden space-y-2.5">
            {[
              { icon: Target, title: "Smart Matching", desc: "AI connects you with the right brand opportunities." },
              { icon: BarChart3, title: "Real-time Analytics", desc: "Track performance and engagement metrics." },
              { icon: Users, title: "Creator Profiles", desc: "Verified portfolio to showcase your work." },
              { icon: Shield, title: "Secure Payments", desc: "Escrow protection and verified partnerships." },
              { icon: Globe, title: "Pan-African Reach", desc: "15+ countries with localized support." },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="flex gap-3 items-start bg-[#111111] rounded-xl border border-white/[0.06] p-3.5">
                  <div className="p-2 rounded-lg bg-white/5 border border-white/10 flex-shrink-0">
                    <Icon className="w-4 h-4 text-white" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                    <p className="text-xs text-white/55 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop: bento grid */}
          <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            <BentoFeature
              icon={Target}
              title="Smart Campaign Matching"
              description="AI-powered algorithm connects you with opportunities that match your niche, audience, and performance history."
              size="large"
            />
            <BentoFeature
              icon={BarChart3}
              title="Real-time Analytics"
              description="Track campaign performance, engagement metrics, and ROI with comprehensive dashboards."
            />
            <BentoFeature
              icon={Users}
              title="Creator Profiles"
              description="Build a professional portfolio with verified metrics and showcase your best work to brands."
            />
            <BentoFeature
              icon={Shield}
              title="Secure & Protected"
              description="Escrow payments, dispute resolution, and verified partnerships ensure safe transactions for everyone."
              size="large"
            />
            <BentoFeature
              icon={Globe}
              title="Pan-African Reach"
              description="Connect with brands and creators across 15+ African countries with localized support."
            />
          </div>
        </div>
      </section>

      <section id="creators" className="relative py-10 sm:py-32 px-4 sm:px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-16">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/5 border border-white/10 mb-3 sm:mb-6">
                <TrendingUp className="w-4 h-4 text-[#FF0000]" />
                <span className="text-xs sm:text-sm text-white/75 font-medium">
                  Success Stories
                </span>
              </div>
              <h2 className="text-2xl sm:text-5xl font-bold mb-2 sm:mb-6 tracking-tight">
                Meet our top creators
              </h2>
              <p className="text-sm sm:text-xl text-white/75">
                Real people building sustainable careers through brand
                partnerships
              </p>
            </div>
            <button
              type="button"
              className="hidden lg:flex items-center gap-2 px-6 py-3 rounded-xl border border-white/10 hover:border-white/20 hover:bg-white/5 transition-all"
            >
              <span className="text-sm font-medium">View all creators</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile: only 2 creators */}
          <div className="grid grid-cols-2 gap-3 sm:hidden">
            <CreatorCard
              name="Chioma Adeleke"
              location="Lagos, Nigeria"
              followers="145K"
              image="https://images.unsplash.com/photo-1758521540445-d6e38cb25097?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwd29tYW4lMjBjYW1lcmElMjBzbWFydHBob25lfGVufDF8fHx8MTc2OTc2MzI1MHww&ixlib=rb-4.1.0&q=80&w=480"
              niche="Fashion & Lifestyle"
              earnings="₦2.4M"
              verified
            />
            <CreatorCard
              name="Kwame Osei"
              location="Accra, Ghana"
              followers="98K"
              image="https://images.unsplash.com/photo-1684337399050-0412ebed8005?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxuaWdlcmlhbiUyMGNyZWF0b3IlMjBjb250ZW50fGVufDF8fHx8MTc2OTc2MzI1MHww&ixlib=rb-4.1.0&q=80&w=480"
              niche="Tech & Innovation"
              earnings="$18K"
              verified
            />
          </div>

          {/* Desktop: all 4 creators */}
          <div className="hidden sm:grid lg:grid-cols-4 sm:grid-cols-2 gap-6">
            <CreatorCard
              name="Chioma Adeleke"
              location="Lagos, Nigeria"
              followers="145K"
              image="https://images.unsplash.com/photo-1758521540445-d6e38cb25097?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwd29tYW4lMjBjYW1lcmElMjBzbWFydHBob25lfGVufDF8fHx8MTc2OTc2MzI1MHww&ixlib=rb-4.1.0&q=80&w=480"
              niche="Fashion & Lifestyle"
              earnings="₦2.4M"
              verified
            />
            <CreatorCard
              name="Kwame Osei"
              location="Accra, Ghana"
              followers="98K"
              image="https://images.unsplash.com/photo-1684337399050-0412ebed8005?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxuaWdlcmlhbiUyMGNyZWF0b3IlMjBjb250ZW50fGVufDF8fHx8MTc2OTc2MzI1MHww&ixlib=rb-4.1.0&q=80&w=480"
              niche="Tech & Innovation"
              earnings="$18K"
              verified
            />
            <CreatorCard
              name="Amara Okonkwo"
              location="Nairobi, Kenya"
              followers="210K"
              image="https://images.unsplash.com/photo-1655720357761-f18ea9e5e7e6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwZW50cmVwcmVuZXVyJTIwbGFwdG9wfGVufDF8fHx8MTc2OTc2MzI1MXww&ixlib=rb-4.1.0&q=80&w=480"
              niche="Business & Finance"
              earnings="$32K"
              verified
            />
            <CreatorCard
              name="Zainab Ibrahim"
              location="Kigali, Rwanda"
              followers="67K"
              image="https://images.unsplash.com/photo-1751394211293-66bebbbd7149?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwdGVhbSUyMGNvbGxhYm9yYXRpb258ZW58MXx8fHwxNzY5NzYzMjUyfDA&ixlib=rb-4.1.0&q=80&w=480"
              niche="Food & Travel"
              earnings="$15K"
              verified
            />
          </div>

          {/* Stats — compact 2x2 on mobile */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-8 mt-8 sm:mt-20 pt-8 sm:pt-20 border-t border-white/[0.06]">
            {[
              { value: "15,000+", label: "Active Creators", isPayout: false },
              { value: "$2.5M+", label: "Total Payouts", isPayout: true },
              { value: "500+", label: "Brand Partners", isPayout: false },
              { value: "98%", label: "Satisfaction", isPayout: false },
            ].map((stat, i) => (
              <div key={i} className="text-center">
                <div
                  className={`text-2xl sm:text-5xl font-bold mb-1 sm:mb-2 ${
                    stat.isPayout ? "text-[#FF0000]" : "text-white"
                  }`}
                >
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm text-white/55">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative py-10 sm:py-32 px-4 sm:px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-20">
            <h2 className="text-2xl sm:text-5xl font-bold mb-2 sm:mb-6 tracking-tight">
              Secure payments,{" "}
              <span className="text-white/55 sm:block">built for Africa</span>
            </h2>
            <p className="text-sm sm:text-xl text-white/75">
              Enterprise-grade security with local payment infrastructure
            </p>
          </div>

          <PaymentLogos />

          {/* Mobile: compact inline features */}
          <div className="sm:hidden flex flex-wrap justify-center gap-3 mt-6">
            {["Escrow Protection", "Verified Partners", "Instant Withdrawals"].map((label) => (
              <div key={label} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/[0.06]">
                <CheckCircle className="w-3 h-3 text-[#FF0000]" />
                <span className="text-xs text-white/75">{label}</span>
              </div>
            ))}
          </div>

          {/* Desktop: full cards */}
          <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8 mt-12 sm:mt-20">
            {[
              {
                icon: Shield,
                title: "Escrow Protection",
                description:
                  "Funds are held securely until work is completed and approved by both parties.",
              },
              {
                icon: CheckCircle,
                title: "Verified Partners",
                description:
                  "All creators and brands go through verification to ensure authenticity and quality.",
              },
              {
                icon: Zap,
                title: "Instant Withdrawals",
                description:
                  "Withdraw earnings anytime to your local bank account, mobile money, or digital wallet.",
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="group relative">
                  <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 shadow-[0_0_30px_rgba(255,0,0,0.2)]" />
                  <div className="relative bg-[#111111] rounded-2xl border border-white/[0.06] p-6 sm:p-8 hover:border-white/10 transition-all duration-300">
                    <div className="inline-flex p-3 rounded-xl bg-[#161616] border border-white/10 mb-4 sm:mb-6">
                      <Icon className="w-6 h-6 text-white" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-xl font-semibold text-white mb-3">
                      {item.title}
                    </h3>
                    <p className="text-white/75 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="relative py-12 sm:py-40 px-4 sm:px-8 overflow-hidden">
        <div className="absolute inset-0 bg-[#000000]" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#FF0000]/10 via-transparent to-[#FF0000]/5 hidden sm:block" />
        <div className="absolute inset-0 hidden sm:block">
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjAzIiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=")`,
            }}
          />
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          <h2 className="text-2xl sm:text-6xl lg:text-7xl font-bold mb-3 sm:mb-8 leading-[1.1] tracking-tight">
            Start earning from{" "}
            <span className="relative inline-block sm:mt-2">
              <span className="text-white">your creativity</span>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 sm:h-1.5 bg-[#FF0000]" />
            </span>
          </h2>

          <p className="text-sm sm:text-xl text-white/75 mb-6 sm:mb-12 max-w-2xl mx-auto leading-relaxed">
            Join thousands of African creators. No setup fees, free to join.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-3 sm:gap-6 mb-6 sm:mb-12">
            <Link to="/signup">
              <GradientButton size="lg" className="w-full sm:w-auto justify-center">
                Get Started
                <ArrowRight className="w-5 h-5 ml-2 inline" />
              </GradientButton>
            </Link>
            <button
              type="button"
              className="hidden sm:block px-8 py-4 rounded-xl border border-white/15 hover:border-white/30 hover:bg-white/5 transition-all duration-300 font-medium text-lg backdrop-blur-sm"
            >
              Talk to Sales
            </button>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 sm:gap-8 text-xs sm:text-sm text-white/75">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <CheckCircle className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#FF0000]" />
              <span>No credit card</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <CheckCircle className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#FF0000]" />
              <span>Free forever</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <CheckCircle className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#FF0000]" />
              <span>Setup in minutes</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/[0.06] py-8 sm:py-16 px-4 sm:px-8">
        <div className="max-w-[1400px] mx-auto">
          {/* Mobile: compact footer */}
          <div className="sm:hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <img src={LOGO_SRC} alt="Dobble Tap" className="w-7 h-7" decoding="async" loading="lazy" />
                <span className="text-base font-bold">Dobble Tap</span>
              </div>
              <div className="flex gap-3">
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.name}
                    href={social.href}
                    aria-label={social.name}
                    className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center"
                  >
                    {social.icon("w-3.5 h-3.5 text-white/55")}
                  </a>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/40">
              <span>© 2026 Dobble Tap</span>
              <a href="#" className="hover:text-white transition-colors">Privacy</a>
              <a href="#" className="hover:text-white transition-colors">Terms</a>
            </div>
          </div>

          {/* Desktop: full footer */}
          <div className="hidden sm:block">
            <div className="grid md:grid-cols-5 gap-12 mb-12">
              <div className="col-span-2">
                <div className="flex items-center gap-3 mb-4">
                  <img src={LOGO_SRC} alt="Dobble Tap" className="w-10 h-10" decoding="async" loading="lazy" />
                  <span className="text-xl font-bold">Dobble Tap</span>
                </div>
                <p className="text-sm text-white/55 mb-6 max-w-sm">
                  The infrastructure layer of the African creator economy.
                  Building the future of brand-creator partnerships.
                </p>
                <div className="flex gap-4">
                  {SOCIAL_LINKS.map((social) => (
                    <a
                      key={social.name}
                      href={social.href}
                      aria-label={social.name}
                      className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 hover:border-white/20 transition-all"
                    >
                      {social.icon("w-4 h-4 text-white/55")}
                    </a>
                  ))}
                </div>
              </div>

              {[
                {
                  title: "Product",
                  links: ["Features", "Pricing", "For Creators", "For Brands", "API"],
                },
                {
                  title: "Company",
                  links: ["About", "Careers", "Blog", "Press Kit", "Contact"],
                },
                {
                  title: "Legal",
                  links: ["Privacy", "Terms", "Security", "Cookies", "Licenses"],
                },
              ].map((column, i) => (
                <div key={i}>
                  <h4 className="font-semibold text-white mb-4">
                    {column.title}
                  </h4>
                  <ul className="space-y-3">
                    {column.links.map((link) => (
                      <li key={link}>
                        <a
                          href="#"
                          className="text-sm text-white/55 hover:text-white transition-colors"
                        >
                          {link}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="pt-8 border-t border-white/[0.06] flex flex-wrap justify-between items-center gap-4 text-sm text-white/55">
              <p>© 2026 Dobble Tap Technologies. All rights reserved.</p>
              <div className="flex gap-6">
                <a href="#" className="hover:text-white transition-colors">
                  Privacy Policy
                </a>
                <a href="#" className="hover:text-white transition-colors">
                  Terms of Service
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
