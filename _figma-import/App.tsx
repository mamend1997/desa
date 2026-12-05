import { useEffect, useMemo, useRef, useState } from "react";

type Service = {
  title: string;
  description: string;
  accent: string;
  soft: string;
  icon: React.ReactNode;
};

const serviceMeta: Record<
  string,
  { category: string; status: string; detail: string }
> = {
  "Administrasi Desa": {
    category: "Operasional",
    status: "3 permohonan",
    detail: "2 perlu diproses",
  },
  "Pelayanan Desa": {
    category: "Operasional",
    status: "Aktif",
    detail: "Diperbarui hari ini",
  },
  "Perpajakan Desa": {
    category: "Layanan Warga",
    status: "12 data baru",
    detail: "Sinkron 10 menit lalu",
  },
  "Bansos Desa": {
    category: "Layanan Warga",
    status: "2 perlu ditinjau",
    detail: "Diperbarui kemarin",
  },
  Resepsionis: {
    category: "Operasional",
    status: "5 antrean",
    detail: "Loket sedang aktif",
  },
  "Web Desa": {
    category: "Publikasi",
    status: "1 draf berita",
    detail: "Terbit terakhir hari ini",
  },
};

function Icon({
  children,
  size = 20,
}: {
  children: React.ReactNode;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      {children}
    </svg>
  );
}

const services: Service[] = [
  {
    title: "Administrasi Desa",
    description: "Kelola surat, dokumen, dan data administrasi warga.",
    accent: "#2779e8",
    soft: "#eaf3ff",
    icon: (
      <Icon size={64}>
        <path
          d="M4.5 5.5A2.5 2.5 0 0 1 7 3h6.2l3.3 3.3V17a2 2 0 0 1-2 2H7a2.5 2.5 0 0 1-2.5-2.5v-11Z"
          fill="#4a7ce2"
        />
        <path
          d="M8 3.5A2.5 2.5 0 0 1 10.5 1h5.7l3.3 3.4V15a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V3.5Z"
          fill="#32c8c2"
        />
        <path d="M16 1v4h3.5" fill="#8ce3df" />
        <path d="M11 6h5M11 9h3.5" stroke="white" strokeLinecap="round" strokeWidth="1.8" />
        <path
          d="M6 12.5A2.5 2.5 0 0 1 8.5 10H16a2.5 2.5 0 0 1 2.5 2.5V20H8.2A2.2 2.2 0 0 1 6 17.8v-5.3Z"
          fill="#f9bd19"
        />
        <path d="M11 15h4.5" stroke="white" strokeLinecap="round" strokeWidth="2" />
      </Icon>
    ),
  },
  {
    title: "Pelayanan Desa",
    description: "Ajukan dan pantau berbagai kebutuhan pelayanan publik.",
    accent: "#ec8a2e",
    soft: "#fff3e8",
    icon: (
      <Icon size={64}>
        <path d="m5 5 5-4 4 5-5 4-4-5Z" fill="#006d95" />
        <path d="m8 5 6-3 3 6-6 3-3-6Z" fill="#4ba4eb" />
        <path
          d="M10 4.5h7l3 3V15H10V4.5Z"
          fill="#e8eff4"
          stroke="#d4e0e8"
          strokeWidth=".5"
        />
        <path d="M17 4.5v3h3M12 9h6M12 11.5h6M12 14h4" stroke="#a9b6bf" strokeWidth="1" />
        <path
          d="M6.5 10A2.5 2.5 0 0 1 9 7.5h2l2 2h5v9A2.5 2.5 0 0 1 15.5 21H9a2.5 2.5 0 0 1-2.5-2.5V10Z"
          fill="#f6ad49"
        />
        <path d="M9 16h6M9 18.2h7" stroke="#ca8838" strokeLinecap="round" />
        <circle cx="19" cy="12" fill="#22bd50" r="3.2" />
        <path d="m17.4 12 1 1 2.1-2.3" stroke="white" strokeLinecap="round" strokeWidth="1.2" />
      </Icon>
    ),
  },
  {
    title: "Perpajakan Desa",
    description: "Cek informasi dan kelola kewajiban pajak dengan mudah.",
    accent: "#e36c72",
    soft: "#fff0f1",
    icon: (
      <Icon size={64}>
        <path d="M6 2h11l2 2v16l-2-1.5L15 20l-2-1.5L11 20l-2-1.5L6 20V2Z" fill="#d9f3fb" />
        <path d="M17 2v16.5L19 20V4l-2-2Z" fill="#afe6f7" />
        <path d="M9 5h6M8.5 8.5h1M11 8.5h4M8.5 11h1M11 11h4M8.5 13.5h1M11 13.5h4" stroke="#39c6e8" strokeLinecap="round" strokeWidth="1.2" />
        <path d="M9 4h5" stroke="#ed727b" strokeLinecap="round" strokeWidth="1.4" />
        <circle cx="16.5" cy="15.5" fill="#ffd05a" r="4" />
        <path d="M17.8 13.8a2.2 2.2 0 1 0 .5 3.1M18.3 16.9v-1.4h-1.4" stroke="#ed727b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" />
      </Icon>
    ),
  },
  {
    title: "Bansos Desa",
    description: "Informasi penerima dan penyaluran bantuan sosial desa.",
    accent: "#e56191",
    soft: "#fff0f6",
    icon: (
      <Icon size={64}>
        <circle cx="9" cy="7" fill="#ffb19f" r="2" />
        <circle cx="15" cy="7" fill="#ffb19f" r="2" />
        <circle cx="12" cy="5" fill="#ffc7b5" r="2.4" />
        <path d="M6.5 10c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5v2H6.5v-2Z" fill="#17bd4e" />
        <path d="M12.5 10c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5v2h-5v-2Z" fill="#f03a96" />
        <path d="M9 10c0-1.7 1.3-3 3-3s3 1.3 3 3v3H9v-3Z" fill="#18aeea" />
        <path
          d="M3 16.4 8.5 14c.8-.3 1.6-.2 2.3.2l1.3.8 3.8-1c1.2-.3 1.8 1.2.8 1.9l-5.6 3.9c-.8.5-1.7.6-2.6.2L3 18v-1.6Z"
          fill="#ffad98"
        />
        <path d="m11 13.1.7.7 1.5-1.6" stroke="#ffd326" strokeLinecap="round" strokeWidth="1.5" />
      </Icon>
    ),
  },
  {
    title: "Resepsionis",
    description: "Pusat informasi dan antrean kunjungan kantor desa.",
    accent: "#24a9b8",
    soft: "#eafafd",
    icon: (
      <Icon size={64}>
        <circle cx="9" cy="7" fill="#ffd1b5" r="2.3" />
        <path d="M6.5 12a2.5 2.5 0 0 1 5 0v2h-5v-2Z" fill="#0dc0ea" />
        <path d="M4 13h16v2H4z" fill="#506880" />
        <path d="M5 15h14v5H5z" fill="#506880" />
        <path d="M12 15h3v5h-3z" fill="#3d5069" />
        <path d="M13 3.5A4.5 4.5 0 1 1 17.5 8H16l-2.5 1V7A4.5 4.5 0 0 1 13 3.5Z" fill="#13bdea" />
        <path d="M16 3.5v.2M16 5v2" stroke="white" strokeLinecap="round" strokeWidth="1.2" />
      </Icon>
    ),
  },
  {
    title: "Web Desa",
    description: "Berita, potensi, agenda, dan informasi terkini desa.",
    accent: "#675bd6",
    soft: "#f1efff",
    icon: (
      <Icon size={64}>
        <rect width="16" height="18" x="4" y="3" fill="#d5e9f3" rx="2" />
        <path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2H4V5Z" fill="#4c4254" />
        <circle cx="6.5" cy="5" fill="#f4a28e" r=".6" />
        <circle cx="9" cy="5" fill="#f4a28e" r=".6" />
        <circle cx="11.5" cy="5" fill="#f4a28e" r=".6" />
        <path d="M6 9h12v6H6z" fill="#626ee5" />
        <path d="m6 15 3.2-5 2.1 3 1.5-2 2.7 4H6Z" fill="#f7c300" />
        <circle cx="16.5" cy="10" fill="#b9dbeb" r="1.2" />
        <path d="M6.5 17.5h2.5M11 17.5h4M6.5 19h4" stroke="#94b8ce" strokeLinecap="round" strokeWidth=".8" />
      </Icon>
    ),
  },
];

function VillageMark() {
  return (
    <div className="village-mark" aria-hidden="true">
      <img src="/assets/logo-desa-panyingkiran.png" alt="" />
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Service | null>(null);
  const [activeService, setActiveService] = useState<Service | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const filteredServices = useMemo(
    () =>
      services.filter((service) =>
        service.title.toLowerCase().includes(query.toLowerCase()),
      ),
    [query],
  );

  const groupedServices = useMemo(
    () =>
      ["Operasional", "Layanan Warga", "Publikasi"].map((category) => ({
        category,
        items: filteredServices.filter(
          (service) => serviceMeta[service.title].category === category,
        ),
      })),
    [filteredServices],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.key === "/" || (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey))) &&
        !activeService
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSelected(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeService]);

  const enterService = () => {
    if (!selected) return;
    setLoading(true);
    window.setTimeout(() => {
      setActiveService(selected);
      setToast(`${selected.title} berhasil dibuka`);
      setSelected(null);
      setLoading(false);
      window.setTimeout(() => setToast(""), 2800);
    }, 650);
  };

  return (
    <main className="app-shell" data-theme={darkMode ? "dark" : "light"}>
      <header className="topbar">
        <div className="header-inner">
          <a className="brand" href="#" aria-label="Beranda Sistem Digital Desa">
            <VillageMark />
            <span>
              <small>Sistem Digital Desa</small>
              <strong>Desa Panyingkiran</strong>
            </span>
          </a>

          <div className="header-actions">
            <button
              className="icon-button theme-toggle"
              onClick={() => setDarkMode((current) => !current)}
              aria-label={darkMode ? "Gunakan mode terang" : "Gunakan mode gelap"}
              title={darkMode ? "Mode terang" : "Mode gelap"}
            >
              <Icon>
                {darkMode ? (
                  <>
                    <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
                  </>
                ) : (
                  <path d="M20 15.2A8 8 0 0 1 8.8 4 8 8 0 1 0 20 15.2Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" />
                )}
              </Icon>
            </button>
            <button
              className="icon-button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Buka pengaturan"
              aria-expanded={menuOpen}
            >
              <Icon>
                <path d="M12 15.3a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z" stroke="currentColor" strokeWidth="1.8" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
              </Icon>
            </button>
            <button className="profile-button" onClick={() => setMenuOpen(false)}>
              <span>MR</span>
              <span className="profile-copy">
                <small>Administrator</small>
                <strong>M. Rahmat</strong>
              </span>
              <Icon size={16}>
                <path d="m7 9 5 5 5-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
              </Icon>
            </button>
          </div>

          {menuOpen && (
            <div className="settings-popover">
              <strong>Pengaturan sistem</strong>
              <span>Kelola akun dan preferensi Anda.</span>
              <label className="theme-setting">
                <span>Mode gelap</span>
                <input
                  type="checkbox"
                  checked={darkMode}
                  onChange={() => setDarkMode((current) => !current)}
                />
                <i />
              </label>
              <button onClick={() => setMenuOpen(false)}>Buka pengaturan</button>
            </div>
          )}
        </div>
      </header>

      <section className={`content ${activeService ? "service-page-content" : ""}`}>
        {activeService ? (
          <div className="service-page">
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <button onClick={() => setActiveService(null)}>Beranda</button>
              <span>/</span>
              <span>{serviceMeta[activeService.title].category}</span>
              <span>/</span>
              <strong>{activeService.title}</strong>
            </nav>
            <div className="service-page-hero">
              <div className="page-service-icon" style={{ background: activeService.soft }}>
                {activeService.icon}
              </div>
              <div>
                <h1>{activeService.title}</h1>
                <p>{activeService.description}</p>
              </div>
              <button className="back-dashboard" onClick={() => setActiveService(null)}>
                <Icon size={17}>
                  <path d="M19 12H6M11 7l-5 5 5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                </Icon>
                Kembali ke dashboard
              </button>
            </div>
            <div className="module-layout">
              <section className="module-panel">
                <span className="panel-kicker">Ringkasan modul</span>
                <h2>Aktivitas terbaru</h2>
                {["Permohonan baru masuk", "Data warga berhasil diperbarui", "Laporan bulanan tersedia"].map((item, index) => (
                  <div className="activity-row" key={item}>
                    <span>{index + 1}</span>
                    <div><strong>{item}</strong><small>{index === 0 ? "5 menit lalu" : index === 1 ? "Hari ini, 09:42" : "Kemarin"}</small></div>
                    <button aria-label={`Buka ${item}`}>
                      <Icon size={17}><path d="M5 12h13M13 7l5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></Icon>
                    </button>
                  </div>
                ))}
              </section>
              <aside className="quick-action-panel">
                <span className="panel-kicker">Aksi cepat</span>
                <h2>Mulai pekerjaan</h2>
                <button style={{ background: activeService.accent }}>Buat data baru</button>
                <button>Lihat semua data</button>
                <p>Terakhir diperbarui hari ini pukul 10:24</p>
              </aside>
            </div>
          </div>
        ) : (
        <>
        <div className="welcome">
          <div>
            <h1>Selamat datang, <em>Pak Rahmat</em></h1>
            <p>Akses seluruh layanan Desa Panyingkiran dalam satu tempat.</p>
          </div>
          <label className="search">
            <Icon>
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
              <path d="m16 16 4 4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
            </Icon>
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari layanan..."
              aria-label="Cari layanan"
            />
            <kbd>Ctrl K</kbd>
          </label>
        </div>

        <div className="stats-grid">
          {[
            ["24", "Permohonan hari ini", "+8% dari kemarin"],
            ["7", "Menunggu diproses", "Perlu perhatian"],
            ["186", "Selesai bulan ini", "96% tepat waktu"],
          ].map(([value, label, note], index) => (
            <article className="stat-card" key={label}>
              <span className={`stat-icon stat-${index + 1}`}>
                <Icon size={19}>
                  {index === 0 ? <path d="M5 4h14v16H5zM8 8h8M8 12h5M8 16h3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /> :
                    index === 1 ? <path d="M12 7v5l3 2M21 12a9 9 0 1 1-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /> :
                    <path d="m5 12 4 4L19 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />}
                </Icon>
              </span>
              <div><strong>{value}</strong><span>{label}</span></div>
              <small>{note}</small>
            </article>
          ))}
        </div>

        <div className="section-heading">
          <div>
            <h2>Pilih layanan desa</h2>
          </div>
          <p>{filteredServices.length} layanan tersedia</p>
        </div>

        {groupedServices.map((group) => group.items.length > 0 && (
          <section className="service-group" key={group.category}>
            <div className="group-label">
              <h3>{group.category}</h3>
              <span>{group.items.length} layanan</span>
            </div>
            <div className="service-grid">
          {group.items.map((service, index) => (
            <button
              className="service-card"
              key={service.title}
              onClick={() => setSelected(service)}
              style={
                {
                  "--accent": service.accent,
                  "--soft": service.soft,
                  "--delay": `${index * 60}ms`,
                } as React.CSSProperties
              }
            >
              <span className="card-top">
                <span className="service-icon">{service.icon}</span>
                <span className="arrow">
                  <Icon size={18}>
                    <path d="M5 12h13M13 7l5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                  </Icon>
                </span>
              </span>
              <span className="card-copy">
                <span className="service-status"><i /> {serviceMeta[service.title].status}</span>
                <strong>{service.title}</strong>
                <span>{service.description}</span>
              </span>
              <span className="card-footer">
                <small>{serviceMeta[service.title].detail}</small>
                <span className="open-label">Buka layanan <Icon size={14}><path d="M4 12h14M13 7l5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></Icon></span>
              </span>
            </button>
          ))}
            </div>
          </section>
        ))}

        {filteredServices.length === 0 && (
          <div className="empty-state">
            <strong>Layanan tidak ditemukan</strong>
            <span>Coba gunakan kata kunci yang berbeda.</span>
            <button onClick={() => setQuery("")}>Hapus pencarian</button>
          </div>
        )}

        <footer>
          <span>© 2025 Pemerintah Desa Panyingkiran</span>
          <span className="system-status"><i /> Sistem beroperasi normal</span>
        </footer>
        </>
        )}
      </section>

      {selected && (
        <div className="modal-backdrop" onMouseDown={() => setSelected(null)}>
          <section
            className="service-modal"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="Tutup">
              <Icon size={18}>
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
              </Icon>
            </button>
            <div className="modal-icon" style={{ background: selected.soft }}>
              {selected.icon}
            </div>
            <span className="modal-kicker">Layanan Desa</span>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setSelected(null)}>Kembali</button>
              <button className="primary" style={{ background: selected.accent }} onClick={enterService} disabled={loading}>
                {loading ? <><span className="spinner" /> Memuat...</> : <>Masuk layanan
                <Icon size={17}>
                  <path d="M5 12h13M13 7l5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                </Icon></>}
              </button>
            </div>
          </section>
        </div>
      )}
      {toast && <div className="toast" role="status"><span><Icon size={16}><path d="m4 12 5 5L20 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></Icon></span>{toast}</div>}
    </main>
  );
}
