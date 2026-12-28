import "./PrivacyLinks.css";

export default function PrivacyLinks() {
  return (
    <footer className="ntac-privacy-links" aria-label="개인정보 안내">
      <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noopener noreferrer">
        개인정보처리방침 <span className="ntac-privacy-sr">(새 창)</span>
      </a>
      <a href="mailto:budcompany.kr@gmail.com">개인정보 문의</a>
    </footer>
  );
}
