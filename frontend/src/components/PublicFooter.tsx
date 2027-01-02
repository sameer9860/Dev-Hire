import Link from 'next/link';
import { FaGithub, FaLinkedinIn } from 'react-icons/fa6';
import { MdEmail } from 'react-icons/md';

const socialLinks = [
  { icon: FaGithub, label: 'GitHub', href: 'https://github.com/sameer9860' },
  {
    icon: FaLinkedinIn,
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/samir-khatiwada-a34708346/',
  },
  { icon: MdEmail, label: 'Email', href: 'mailto:samirkhatiwada68@gmail.com' },
];

const footerLinks = {
  'For Candidates': [
    { label: 'Browse Jobs', href: '/jobs' },
    { label: 'Create Developer Account', href: '/register/developer' },
  ],
  'For Employers': [
    { label: 'Become an Employer', href: '/register/company' },
  ],
  'Helpful Resources': [
    { label: 'FAQs', href: '/#faqs' },
    { label: 'Contact Us', href: '/contact' },
    { label: 'Privacy Policy', href: '/privacy-policy' },
    { label: 'Terms of Use', href: '/terms-and-conditions' },
  ],
};

export default function PublicFooter() {
  return (
    <footer className="border-t border-zinc-100 bg-zinc-950">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="mb-4 inline-flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
                <span className="text-sm font-bold text-zinc-950">DH</span>
              </div>
              <span className="text-lg font-bold text-white">DevHire</span>
            </Link>
            <p className="mb-6 max-w-sm text-sm leading-relaxed text-zinc-400">
              DevHire connects tech companies with developers. Browse open
              positions, apply in minutes, and track every application all in
              one place.
            </p>
            <div className="flex items-center gap-3">
              {socialLinks.map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith('http') ? '_blank' : undefined}
                  rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([heading, links]) => {
            const headingId = `footer-${heading.toLowerCase().replaceAll(' ', '-')}`;
            return (
              <div key={heading}>
                <h2 id={headingId} className="mb-4 text-sm font-semibold text-white">
                  {heading}
                </h2>
                <nav aria-labelledby={headingId}>
                  <ul className="space-y-3">
                    {links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="text-sm text-zinc-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p className="text-sm text-zinc-500">
            © {new Date().getFullYear()} DevHire. All rights reserved.
          </p>
          <p className="text-sm text-zinc-500">
            Developed by{' '}
            <a
              href="https://samirkhatiwada.com.np/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-zinc-300 transition-colors hover:text-white"
            >
              Samir Khatiwada
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
