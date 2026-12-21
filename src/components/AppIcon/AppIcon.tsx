import React from 'react';
import { publicAsset } from '../../utils/publicAsset';
import './appicon.css';

type Props = {
  title: string;
  icon: string | React.ReactElement;
  onOpen: () => void;
  selectOnClick?: boolean;
};

export const AppIcon: React.FC<Props> = ({ title, icon, onOpen, selectOnClick }) => {
  return (
    <button className="app-icon" onDoubleClick={onOpen} onClick={selectOnClick ? undefined : onOpen} onKeyDown={e => { if (selectOnClick && e.key === 'Enter') onOpen(); }} title={title} aria-label={title}>
      {typeof icon === 'string' ? <img src={publicAsset(icon)} alt="" /> : icon}
      <span>{title}</span>
    </button>
  );
};
