import type { Metadata } from 'next';
import { LegalDocument } from '@/components/legal/LegalDocument';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms governing access to and use of the DevHire platform.',
  alternates: {
    canonical: '/terms-and-conditions',
  },
};

export default function TermsOfServicePage() {
  return (
    <LegalDocument
      title="Welcome to DevHire Terms and Conditions"
      description="These terms and conditions outline the rules and regulations for using the DevHire website."
      effectiveDate="January 1, 2027"
      sections={[
        {
          title: '1. Acceptance of Terms',
          paragraphs: [
            'By accessing this website, we assume you accept these terms and conditions in full. Do not continue to use the DevHire website if you do not accept all of the terms and conditions stated on this page.',
            'The following terminology applies to these Terms and Conditions, Privacy Statement, and Disclaimer Notice: “Client”, “You”, and “Your” refer to you, the person accessing this website and accepting our terms and conditions. “The Company”, “Ourselves”, “We”, “Our”, and “Us” refer to DevHire. “Party” or “Parties” refer to both you and DevHire. All terms refer to the offer, acceptance, and consideration of services provided by DevHire in accordance with the prevailing laws of Nepal.',
            'DevHire is operated under the name “DevHire” in Bagmati, Nepal.',
          ],
        },
        {
          title: '2. Cookies',
          paragraphs: [
            'We employ the use of cookies. By using the DevHire website, you consent to the use of cookies in accordance with the DevHire Privacy Policy.',
            'Interactive websites commonly use cookies to retrieve user details for each visit. Cookies may be used in certain areas of DevHire to enable functionality and improve ease of use.',
          ],
        },
        {
          title: '3. License',
          paragraphs: [
            'Unless otherwise stated, DevHire and/or its licensors own the intellectual property rights for all material on DevHire. All intellectual property rights are reserved.',
            'You may view and/or print pages from https://devhire-frontend-gamma.vercel.app/ for your own personal use, subject to the restrictions set in these terms and conditions.',
          ],
          orderedItems: [
            'Do not republish material from DevHire.',
            'Do not sell, rent, or sub-license material from DevHire.',
            'Do not reproduce, duplicate, or copy material from DevHire.',
            'Do not redistribute content from DevHire unless the content is specifically made for redistribution.',
          ],
        },
        {
          title: '4. Hyperlinking to Our Content',
          paragraphs: [
            'The following organizations may link to our website without prior written approval:',
          ],
          orderedItems: [
            'Online directories listing DevHire.',
            'Government agencies.',
            'Search engines.',
            'News organizations.',
            'Online directory distributors that list DevHire in the directory in the same manner that they hyperlink to the websites of other listed businesses.',
            'System-wide accredited businesses, except soliciting non-profit organizations, charity shopping malls, and charity fundraising groups.',
          ],
        },
        {
          title: '5. Link Requests',
          paragraphs: [
            'We may consider and approve other link requests in our sole discretion, including requests from consumer information sources, technology communities, associations, online directory distributors, internet portals, professional service firms, educational institutions, and trade associations.',
            'We will approve link requests when we determine that the link will not reflect unfavorably on us or our businesses, the organization has an acceptable record with us, the benefit to DevHire from visibility outweighs any absence of association, and the link fits within the context of general resource or editorial information.',
            'An approved organization may link to our website by use of our corporate name, by use of a uniform resource locator, or by use of another description of our website that makes sense within the context and format of the linking party’s website.',
            'No use of the DevHire logo or other artwork may be allowed for linking without a trademark license agreement.',
            'To request a link, send an email to samirkhatiwada68@gmail.com with your name, organization name, contact information, website URL, URLs you intend to link from, and the DevHire URL you would like to link to. Allow 2–3 weeks for a response.',
          ],
        },
        {
          title: '6. Iframes',
          paragraphs: [
            'Without prior approval and express written permission, you may not create frames around our web pages or use any technique that alters the visual presentation or appearance of the DevHire website.',
          ],
        },
        {
          title: '7. Reservation of Rights',
          paragraphs: [
            'We reserve the right to request removal of all links or any particular link to our website. You agree to remove links immediately upon request.',
            'We also reserve the right to amend these terms and conditions and our linking policy at any time. By continuing to link to our website, you agree to be bound by and follow these linking terms and conditions.',
          ],
        },
        {
          title: '8. Removal of Links',
          paragraphs: [
            'If you find any link on our website objectionable, you may contact us. We will consider requests to remove links but have no obligation to remove them or to respond directly.',
            'We do not warrant the completeness or accuracy of the information on this website. We do not commit to ensuring that the website remains available or that material is kept up to date.',
          ],
        },
        {
          title: '9. Accounts and User Responsibilities',
          paragraphs: [
            'You must provide accurate account information and keep your account credentials secure. Developer, company, and administrator accounts have different permissions and may use only access authorized for their role.',
            'You are responsible for activity performed through your account and must report suspected unauthorized use promptly.',
          ],
          items: [
            'Developers must submit accurate profiles and applications and may not impersonate another person.',
            'Companies must publish accurate and lawful job listings and may use applicant information only for legitimate recruitment purposes.',
            'Users may not spam users, upload malware or prohibited content, evade moderation, bypass security controls, or misuse administrator features.',
          ],
        },
        {
          title: '10. Applications and Hiring',
          paragraphs: [
            'DevHire provides tools for applications and hiring workflows but does not guarantee employment, candidate suitability, job availability, application results, or hiring decisions.',
            'Submitting an application does not create an employment relationship or guarantee a response. Companies remain responsible for recruitment decisions and compliance with applicable employment laws.',
          ],
        },
        {
          title: '11. AI-Assisted Features',
          paragraphs: [
            'DevHire may provide AI-assisted resume parsing, bio enhancement, job-post generation, quality checks, matching, and pitch generation.',
            'AI-generated output may be inaccurate or incomplete and must be reviewed before use. You remain responsible for decisions based on it and should not rely on it as legal or professional advice.',
          ],
        },
        {
          title: '12. Content Liability',
          paragraphs: [
            'We shall have no responsibility or liability for content appearing on your website or external pages. You agree to indemnify and defend us against claims arising out of or based upon your website.',
            'No link may appear on your website or within any context containing content or materials that may be interpreted as libelous, obscene, criminal, or that infringes or advocates infringement of any third-party rights.',
          ],
        },
        {
          title: '13. Account Deletion',
          paragraphs: [
            'Users may delete their account through Settings after password confirmation where available. Deletion may remove or invalidate profile, application, activity, message, and uploaded-content records.',
            'For deletion or account-data questions, contact samirkhatiwada68@gmail.com.',
          ],
        },
        {
          title: '14. Disclaimer',
          paragraphs: [
            'To the maximum extent permitted by applicable law, we exclude all representations, warranties, and conditions relating to our website and use of this website.',
          ],
          orderedItems: [
            'We do not limit or exclude liability for death or personal injury resulting from negligence.',
            'We do not limit or exclude liability for fraud or fraudulent misrepresentation.',
            'We do not limit liability in any way that is not permitted under applicable law.',
            'We do not exclude liability that cannot be excluded under applicable law.',
          ],
        },
        {
          title: '15. Limitation of Liability',
          paragraphs: [
            'The limitations and exclusions of liability in this disclaimer govern all liabilities arising under the disclaimer or in relation to the subject matter of these terms, including liabilities arising in contract, in tort including negligence, and for breach of statutory duty.',
            'To the extent the website and information or services are provided free of charge, we will not be liable for loss or damage of any nature.',
          ],
        },
        {
          title: '16. Governing Law',
          paragraphs: [
            'These terms are governed by the laws applicable in Bagmati Province and Nepal, subject to mandatory laws that cannot be excluded.',
          ],
        },
        {
          title: '17. Changes to These Terms',
          paragraphs: [
            'We reserve the right to amend these terms and conditions at any time. We will update the effective date when material changes are made. Continued use after an update means you accept the revised terms.',
          ],
        },
        {
          title: '18. Contact',
          paragraphs: [
            'For account, legal, linking, or service questions, contact DevHire at samirkhatiwada68@gmail.com.',
          ],
        },
      ]}
    />
  );
}
