interface AlertProps {
  title: string;
  description: string;
}

export function Alert({ title, description }: AlertProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-[16px] w-full rounded-[12px] border-[1.5px] border-[#EE443F] bg-[#FDECEC] p-[16px]"
    >
      <img
        src="/icons/warning-circle.svg"
        alt=""
        width={24}
        height={24}
        className="shrink-0 size-[24px]"
      />
      <div className="flex flex-col gap-[4px] flex-1 min-w-0">
        <p className="text-[16px] font-semibold leading-[24px] text-[#131927]">
          {title}
        </p>
        <p className="text-[14px] leading-[20px] text-[#6D717F]">{description}</p>
      </div>
    </div>
  );
}
