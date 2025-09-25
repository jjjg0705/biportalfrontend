export default function Footer() {
  return (
    <footer className="bg-gray-800 text-white py-4 px-6 mt-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="grid grid-cols-2 gap-1">
            <div className="w-3 h-3 bg-white"></div>
            <div className="w-3 h-3 bg-white"></div>
            <div className="w-3 h-3 bg-white"></div>
            <div className="w-3 h-3 bg-white"></div>
          </div>
          <span className="text-sm">Help Center</span>
        </div>
        <div className="text-sm text-gray-400">
          © Ying Fu Jiao Yu 2025. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
