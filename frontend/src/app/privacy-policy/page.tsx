import type { Metadata } from 'next';
import { LegalDocument } from '@/components/legal/LegalDocument';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how DevHire collects, uses, shares, and protects personal information.',
  alternates: {
    canonical: '/privacy-policy',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      description="At DevHire, accessible from https://devhire-frontend-gamma.vercel.app/, one of our main priorities is the privacy of our visitors."
      effectiveDate="January 1, 2027"
      sections={[
        {
          title: '1. Who We Are',
          paragraphs: [
            'DevHire is operated under the name “DevHire” and based in Bagmati, Nepal. Our website address is https://devhire-frontend-gamma.vercel.app/.',
            'If you have additional questions or require more information about this Privacy Policy, do not hesitate to contact us at samirkhatiwada68@gmail.com.',
            'This Privacy Policy applies only to our online activities and is valid for visitors to our website and users who share or collect information through DevHire. It does not apply to information collected offline or through channels outside this website.',
          ],
        },
        {
          title: '2. Information You Provide',
          paragraphs: [
            'When you register for a DevHire account, we collect account information such as your username, email address, password in protected form, role, profile photo, and account status.',
            'Developer users may provide a name, bio, location, phone number, resume, education, experience, projects, skills, achievements, training, languages, and social links.',
            'Company users may provide a company name, contact person, website, company size, category, address, photos, contact email, phone number, and social links.',
            'We may also collect job listings, applications, cover letters, resumes, saved jobs, direct messages, application status updates, notifications, support submissions, and account activity.',
          ],
        },
        {
          title: '3. Comments and Communication',
          paragraphs: [
            'When visitors or users submit comments or contact messages, we collect the information shown in the submitted form, along with technical data such as IP address and browser user-agent information where needed to prevent abuse or spam.',
            'Direct messages and application information are used to support communication between authorized developers, companies, and administrators.',
          ],
        },
        {
          title: '4. Media and Uploaded Files',
          paragraphs: [
            'If you upload images or resume files to DevHire, you should avoid uploading information you do not want to share. Images containing embedded location data or resumes containing sensitive personal information may expose that information when downloaded or viewed.',
          ],
        },
        {
          title: '5. Cookies',
          paragraphs: [
            'DevHire uses cookies and browser local storage for authentication, session continuity, notification preferences, security, and interface settings.',
            'When you log in, we may store authentication and display information in cookies or browser storage. These records help keep you signed in and remember the preferences you selected.',
            'Temporary or authentication records may expire after a set period or be removed when you log out. You can control cookies and browser storage through your browser settings; disabling them may prevent protected features from working.',
          ],
        },
        {
          title: '6. Embedded Content and Third Parties',
          paragraphs: [
            'Pages on DevHire may include embedded content or links to external websites. Embedded content from other websites behaves in the same way as if you visited that website directly.',
            'Those third-party websites may collect data, use cookies, embed additional tracking, or monitor your interaction with their content. Google OAuth and GitHub OAuth, where enabled, may receive limited authorization data needed to sign you in.',
          ],
        },
        {
          title: '7. Who We Share Your Data With',
          paragraphs: [
            'We may share information with infrastructure, database, hosting, storage, email, authentication, security, and support providers only as reasonably necessary to operate DevHire.',
            'We do not sell personal information. We may disclose information if reasonably necessary to comply with law, enforce platform policies, investigate misuse, protect users or the public, respond to lawful process, or resolve fraud or security incidents.',
          ],
        },
        {
          title: '8. How Long We Retain Your Data',
          paragraphs: [
            'For registered users, we store the personal information provided in the user profile while the account remains active. Developers and companies may edit profile information from their Profile section.',
            'Account, application, notification, activity, support, and security records are retained for as long as reasonably necessary to provide the service, maintain security, comply with legal obligations, resolve disputes, and prevent abuse.',
            'Deleted account or listing data may remain in backups for a limited period and may remain only where required for legal, fraud-prevention, security, or administrative purposes.',
          ],
        },
        {
          title: '9. What Rights You Have Over Your Data',
          paragraphs: [
            'If you have a DevHire account, you may request a copy or export of personal data held about you. You may also request correction or deletion of personal data, subject to legal, security, fraud-prevention, and administrative requirements.',
            'You may update profile information through Profile and change your password or notification preferences through Settings. Account deletion is available through the account deletion feature after password confirmation where available.',
            'To exercise a privacy request, contact samirkhatiwada68@gmail.com.',
          ],
        },
        {
          title: '10. How We Protect Your Information',
          paragraphs: [
            'DevHire uses authentication controls, role-based authorization, password protection, validation, secure transport, and server-side checks designed to reduce unauthorized access.',
            'We regularly review the platform for security vulnerabilities and restrict sensitive information to authorized users and authorized service providers. No internet or storage system is completely secure, but we work to protect your personal information through reasonable administrative and technical measures.',
          ],
        },
        {
          title: '11. Third-Party Disclosures',
          paragraphs: [
            'We do not sell or trade personally identifiable information. We may share limited information with hosting and infrastructure partners that help us operate the website, provided they agree to keep the information confidential.',
            'We may release information when we believe it is appropriate to comply with law, enforce platform policies, or protect our users, our rights, property, or safety.',
          ],
        },
        {
          title: '12. Permissible Age',
          paragraphs: [
            'The Services are not intended for users under the age of 14, unless permitted under applicable local laws. We do not knowingly collect personal information from or market to anyone under the permissible age.',
            'If we become aware that a person submitted personal information while under the applicable minimum age, we will delete the account and related information as soon as reasonably possible.',
          ],
        },
        {
          title: '13. Amendments',
          paragraphs: [
            'We may change this Privacy Policy from time to time and in our sole discretion. Updates become effective when posted on this page.',
            'You should review this Privacy Policy regularly for changes. Continued use of DevHire after an update constitutes acceptance of the revised policy.',
          ],
        },
        {
          title: '14. User Consent',
          paragraphs: [
            'By using DevHire and providing your information, you consent to the collection and use of information you disclose in accordance with this Privacy Policy.',
          ],
        },
        {
          title: '15. Advertising and Analytics',
          paragraphs: [
            'DevHire does not currently claim to operate a payment marketplace or process card information. If advertising or third-party analytics are enabled in the future, third-party providers may use cookies, JavaScript, or similar technologies to provide and measure advertisements or usage.',
            'Third-party advertising providers may receive information such as your IP address or browser interactions. We do not control their cookies or privacy practices, and you should review their policies directly.',
          ],
        },
        {
          title: '16. CCPA Privacy Rights',
          paragraphs: [
            'Where applicable, California consumers may have the right to request disclosure of categories or specific pieces of personal information collected, request deletion, or decline sale of personal information.',
            'If you make a request, we will respond within the period required by applicable law. Exercise of these rights may be sent to samirkhatiwada68@gmail.com.',
          ],
        },
        {
          title: '17. GDPR Data Protection Rights',
          paragraphs: [
            'Where GDPR applies, you may have the right of access, rectification, erasure, restriction, objection, and data portability.',
            'You may request copies of personal data, correction of inaccurate information, completion of incomplete information, deletion under applicable conditions, restriction of processing, or transfer of collected data to another organization or directly to you.',
            'Requests may be sent to samirkhatiwada68@gmail.com. We will respond within the period required by applicable law.',
          ],
        },
        {
          title: '18. Contact',
          paragraphs: [
            'DevHire, Bagmati, Nepal. Privacy and account requests: samirkhatiwada68@gmail.com.',
          ],
        },
      ]}
    />
  );
}
