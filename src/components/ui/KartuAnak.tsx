interface KartuAnakProps {
  inisial: string;
  nama: string;
  keterangan: string;
  onClick?: () => void;
}

export function KartuAnak({
  inisial,
  nama,
  keterangan,
  onClick,
}: KartuAnakProps) {
  const content = (
    <>
      <div className="size-[40px] rounded-full bg-[#4E61F6] text-white flex items-center justify-center shrink-0 text-[16px] font-semibold leading-[24px]">
        {inisial}
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-[2px] text-left">
        <p className="text-[16px] font-semibold leading-[24px] text-[#0E0E0E] truncate">
          {nama}
        </p>
        <p className="text-[14px] leading-[20px] text-[#646464] truncate">
          {keterangan}
        </p>
      </div>
      <img
        src="/icons/nav-arrow-right.svg"
        alt=""
        width={20}
        height={20}
        className="size-[20px] shrink-0"
      />
    </>
  );

  const baseClass =
    "w-full bg-white border border-[#E6E8EE] rounded-[16px] pl-[16px] pr-[12px] py-[14px] flex items-center gap-[12px] transition-colors";

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} hover:border-[#4E61F6]/50 active:bg-[#F7F8FA] cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
