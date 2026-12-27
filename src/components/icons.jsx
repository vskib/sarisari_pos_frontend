/**
 * Every icon in the app comes from here, so they all share one look: Phosphor's two-tone style, and a bold line for
 * small marks such as plus and close. Each icon is imported by itself, so only the ones in use are downloaded.
 */
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ArrowsClockwise';
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/ArrowsLeftRight';
import { BarcodeIcon } from '@phosphor-icons/react/Barcode';
import { BellIcon } from '@phosphor-icons/react/Bell';
import { BellRingingIcon } from '@phosphor-icons/react/BellRinging';
import { BowlSteamIcon } from '@phosphor-icons/react/BowlSteam';
import { CalendarDotsIcon } from '@phosphor-icons/react/CalendarDots';
import { CameraIcon } from '@phosphor-icons/react/Camera';
import { CaretLeftIcon } from '@phosphor-icons/react/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/CaretRight';
import { ChatCircleTextIcon } from '@phosphor-icons/react/ChatCircleText';
import { CheckIcon } from '@phosphor-icons/react/Check';
import { CheckCircleIcon } from '@phosphor-icons/react/CheckCircle';
import { CircleNotchIcon } from '@phosphor-icons/react/CircleNotch';
import { ClipboardTextIcon } from '@phosphor-icons/react/ClipboardText';
import { ClockIcon } from '@phosphor-icons/react/Clock';
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/ClockCounterClockwise';
import { CloudArrowUpIcon } from '@phosphor-icons/react/CloudArrowUp';
import { CoinsIcon } from '@phosphor-icons/react/Coins';
import { CookieIcon } from '@phosphor-icons/react/Cookie';
import { CopyIcon } from '@phosphor-icons/react/Copy';
import { CowIcon } from '@phosphor-icons/react/Cow';
import { CreditCardIcon } from '@phosphor-icons/react/CreditCard';
import { CylinderIcon } from '@phosphor-icons/react/Cylinder';
import { DotsThreeIcon } from '@phosphor-icons/react/DotsThree';
import { DownloadSimpleIcon } from '@phosphor-icons/react/DownloadSimple';
import { EyeIcon } from '@phosphor-icons/react/Eye';
import { FilePdfIcon } from '@phosphor-icons/react/FilePdf';
import { FlashlightIcon } from '@phosphor-icons/react/Flashlight';
import { HandCoinsIcon } from '@phosphor-icons/react/HandCoins';
import { HandSoapIcon } from '@phosphor-icons/react/HandSoap';
import { KeyIcon } from '@phosphor-icons/react/Key';
import { LockKeyIcon } from '@phosphor-icons/react/LockKey';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/MagnifyingGlass';
import { MinusIcon } from '@phosphor-icons/react/Minus';
import { MoneyIcon } from '@phosphor-icons/react/Money';
import { PackageIcon } from '@phosphor-icons/react/Package';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import { PintGlassIcon } from '@phosphor-icons/react/PintGlass';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { PrinterIcon } from '@phosphor-icons/react/Printer';
import { ReceiptIcon } from '@phosphor-icons/react/Receipt';
import { ShareNetworkIcon } from '@phosphor-icons/react/ShareNetwork';
import { ShoppingCartSimpleIcon } from '@phosphor-icons/react/ShoppingCartSimple';
import { SprayBottleIcon } from '@phosphor-icons/react/SprayBottle';
import { SquaresFourIcon } from '@phosphor-icons/react/SquaresFour';
import { StarIcon } from '@phosphor-icons/react/Star';
import { StorefrontIcon } from '@phosphor-icons/react/Storefront';
import { TagIcon } from '@phosphor-icons/react/Tag';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { TrendUpIcon } from '@phosphor-icons/react/TrendUp';
import { UserCircleIcon } from '@phosphor-icons/react/UserCircle';
import { UserPlusIcon } from '@phosphor-icons/react/UserPlus';
import { UsersThreeIcon } from '@phosphor-icons/react/UsersThree';
import { WarningIcon } from '@phosphor-icons/react/Warning';
import { WifiSlashIcon } from '@phosphor-icons/react/WifiSlash';
import { XIcon } from '@phosphor-icons/react/X';

const inWeight = (weight) => (Icon) => function AppIcon(props) { return <Icon weight={weight} {...props} />; };
const twoTone = inWeight('duotone');
const bold = inWeight('bold');

export const AccountIcon = twoTone(UserCircleIcon);
export const AddPersonIcon = twoTone(UserPlusIcon);
export const AlertIcon = twoTone(WarningIcon);
export const BackIcon = bold(CaretLeftIcon);
export const BarcodeScanIcon = twoTone(BarcodeIcon);
export const BellAppIcon = twoTone(BellIcon);
export const BellSentIcon = twoTone(BellRingingIcon);
export const CalendarIcon = twoTone(CalendarDotsIcon);
export const CameraAppIcon = twoTone(CameraIcon);
export const CardIcon = twoTone(CreditCardIcon);
export const CartIcon = twoTone(ShoppingCartSimpleIcon);
export const CashIcon = twoTone(MoneyIcon);
export const ClockAppIcon = twoTone(ClockIcon);
export const CloseIcon = bold(XIcon);
export const CoinsAppIcon = twoTone(CoinsIcon);
export const CopyAppIcon = twoTone(CopyIcon);
export const DashboardIcon = twoTone(SquaresFourIcon);
export const DoneIcon = twoTone(CheckCircleIcon);
export const DownloadIcon = bold(DownloadSimpleIcon);
export const EditIcon = twoTone(PencilSimpleIcon);
export const FlashIcon = twoTone(FlashlightIcon);
export const HistoryIcon = bold(ClockCounterClockwiseIcon);
export const InventoryIcon = twoTone(ClipboardTextIcon);
export const LessIcon = bold(MinusIcon);
export const LockIcon = twoTone(LockKeyIcon);
export const MessageIcon = twoTone(ChatCircleTextIcon);
export const MoreIcon = bold(DotsThreeIcon);
export const NextIcon = bold(CaretRightIcon);
export const OfflineIcon = bold(WifiSlashIcon);
export const PasswordIcon = twoTone(KeyIcon);
export const PdfIcon = twoTone(FilePdfIcon);
export const PeopleIcon = twoTone(UsersThreeIcon);
export const PlusAppIcon = bold(PlusIcon);
export const PrintIcon = twoTone(PrinterIcon);
export const ProductIcon = twoTone(PackageIcon);
export const ProfitIcon = bold(TrendUpIcon);
export const RefreshIcon = bold(ArrowsClockwiseIcon);
export const RemoveIcon = twoTone(TrashIcon);
export const SalesIcon = twoTone(ReceiptIcon);
export const SearchIcon = bold(MagnifyingGlassIcon);
export const ShareIcon = twoTone(ShareNetworkIcon);
export const StoreIcon = twoTone(StorefrontIcon);
export const SwapIcon = bold(ArrowsLeftRightIcon);
export const TagAppIcon = twoTone(TagIcon);
export const TickIcon = bold(CheckIcon);
export const UploadIcon = twoTone(CloudArrowUpIcon);
export const UtangIcon = twoTone(HandCoinsIcon);
export const ViewIcon = twoTone(EyeIcon);
export const WaitIcon = bold(CircleNotchIcon);
/** weight is "fill" for a chosen favorite. */
export const FavoriteIcon = StarIcon;

const CATEGORY_ICONS = {
  beverages: twoTone(PintGlassIcon), 'canned goods': twoTone(CylinderIcon), dairy: twoTone(CowIcon), household: twoTone(SprayBottleIcon),
  'personal care': twoTone(HandSoapIcon), 'rice & noodles': twoTone(BowlSteamIcon), snacks: twoTone(CookieIcon),
};
/** The picture for a product that has no photo. A category the store made itself gets a box. */
export function CategoryIcon({ category, ...props }) {
  const Icon = CATEGORY_ICONS[category?.trim().toLowerCase()] ?? ProductIcon;
  return <Icon {...props} aria-hidden="true" />;
}
