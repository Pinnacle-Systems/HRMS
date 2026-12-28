// The Help page shows the setup guide kept in public/user-guide.
const GUIDE_URL = `${import.meta.env.BASE_URL}user-guide/index.html`;

export default function Documentation() {
  return (
    <iframe
      title="Setup and user guide"
      src={GUIDE_URL}
      className="block w-full h-[calc(100vh-110px)] rounded-lg border border-gray-200 bg-white"
    />
  );
}
