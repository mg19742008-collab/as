import { Shield, Globe, Radar, Search, Key, Lock, ArrowRight, Server, Bitcoin, CircleDollarSign } from "lucide-react";

export default function LandingPage() {
  const features = [
    {
      icon: <Globe className="w-6 h-6" />,
      title: "IP & Domain Analysis",
      description: "Analyze IP addresses and domains using public geolocation data, DNS records, and network diagnostics."
    },
    {
      icon: <Server className="w-6 h-6" />,
      title: "DNS Lookup",
      description: "Query DNS records for any domain including A, AAAA, MX, TXT, NS records and WHOIS information."
    },
    {
      icon: <Radar className="w-6 h-6" />,
      title: "Network Diagnostics",
      description: "Run authorized network diagnostics including port scanning and connectivity tests."
    },
    {
      icon: <Search className="w-6 h-6" />,
      title: "Username & Email OSINT",
      description: "Search usernames across platforms, analyze email providers and find digital footprints."
    },
    {
      icon: <Bitcoin className="w-6 h-6" />,
      title: "Bitcoin Address Lookup",
      description: "Lookup Bitcoin addresses to check balance, transactions, and blockchain activity."
    },
    {
      icon: <CircleDollarSign className="w-6 h-6" />,
      title: "Ethereum Address Lookup",
      description: "Analyze Ethereum addresses including balance, token holdings, and transaction history."
    },
    {
      icon: <Key className="w-6 h-6" />,
      title: "Discord & Telegram",
      description: "Decode Discord snowflake IDs and resolve Telegram usernames to user IDs."
    },
    {
      icon: <Lock className="w-6 h-6" />,
      title: "Secure Authentication",
      description: "Industry-standard authentication with encrypted passwords and secure session management."
    }
  ];

  const plans = [
    {
      name: "Basic",
      price: "5",
      period: "/month",
      features: ["IP Geolocation", "Username Search", "Email Analysis", "DNS Lookup", "50 searches/day"]
    },
    {
      name: "Pro",
      price: "20",
      period: "/year",
      features: ["All Basic features", "Port Scanning", "Phone Lookup", "Telegram Search", "Bitcoin Lookup", "Priority support"],
      popular: true
    },
    {
      name: "Ultimate",
      price: "50",
      period: "lifetime",
      features: ["All Pro features", "Unlimited searches", "Discord ID lookup", "Image GPS extraction", "Ethereum Lookup", "API access"]
    }
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6" />
            <span className="text-xl font-bold">Search<span className="text-white/40">X</span></span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#features" className="text-white/60 hover:text-white text-sm transition-colors">Features</a>
            <a href="#pricing" className="text-white/60 hover:text-white text-sm transition-colors">Pricing</a>
            <a
              href="#login"
              className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-lg hover:bg-white/90 transition-all"
            >
              Get Started
            </a>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-sm text-white/60 mb-6">
            <Lock className="w-4 h-4" />
            <span>OSINT & Cybersecurity Platform</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
            Search<span className="text-white/30">X</span>
            <br />
            <span className="text-3xl md:text-4xl text-white/60 font-normal">Intelligence Platform</span>
          </h1>
          <p className="text-lg text-white/50 max-w-2xl mx-auto mb-10 leading-relaxed">
            A cybersecurity and OSINT analysis platform focused on using public information,
            system analysis, and defensive security tools for authorized educational purposes.
          </p>
          <div className="flex items-center justify-center gap-4">
            <a
              href="#login"
              className="flex items-center gap-2 px-6 py-3 bg-white text-black font-semibold rounded-lg hover:bg-white/90 transition-all"
            >
              Start Analyzing
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#features"
              className="flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all"
            >
              Learn More
            </a>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-4">Platform Capabilities</h2>
            <p className="text-white/50 max-w-xl mx-auto">
              Comprehensive tools for authorized security research and public information analysis
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((feature, index) => (
              <div
                key={index}
                className="p-6 bg-white/[0.02] border border-white/5 rounded-xl hover:border-white/10 transition-all group"
              >
                <div className="w-12 h-12 bg-white/5 rounded-lg flex items-center justify-center mb-4 group-hover:bg-white/10 transition-colors">
                  {feature.icon}
                </div>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-white/40 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-6 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-4">Access Plans</h2>
            <p className="text-white/50 max-w-xl mx-auto mb-4">
              Contact the administrator via Discord to activate your account
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white/60 text-sm">
              Discord: ox7l (ID: 1411147755799445595)
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {plans.map((plan, index) => (
              <div
                key={index}
                className={`p-6 rounded-xl border ${
                  plan.popular
                    ? "bg-white/[0.03] border-white/20"
                    : "bg-white/[0.02] border-white/5"
                }`}
              >
                {plan.popular && (
                  <div className="text-xs text-white/60 mb-4">MOST POPULAR</div>
                )}
                <div className="mb-6">
                  <h3 className="text-xl font-semibold mb-1">{plan.name}</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold">{plan.price}</span>
                    <span className="text-white/40">{plan.period}</span>
                  </div>
                </div>
                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature, fIndex) => (
                    <li key={fIndex} className="text-sm text-white/60 flex items-start gap-2">
                      <span className="text-white/30 mt-1.5">-</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <div className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-lg text-white/60">
              Discord: ox7l (ID: 1411147755799445595)
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-6 border-t border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            <span className="font-semibold">Search<span className="text-white/40">X</span></span>
          </div>
          <p className="text-sm text-white/40">
            Educational OSINT platform for authorized security research
          </p>
        </div>
      </footer>
    </div>
  );
}
