import React from 'react';
import { Layout, LayoutProps } from './Layout';

export type MobileContainerProps = LayoutProps;

/**
 * MobileContainer
 * - 공통 Layout 컴포넌트의 래퍼/에일리어스 컴포넌트
 * - 기존 및 타 브랜치 코드와의 호환성을 완벽히 유지합니다.
 */
export const MobileContainer: React.FC<MobileContainerProps> = (props) => {
  return <Layout {...props} />;
};

export default MobileContainer;
