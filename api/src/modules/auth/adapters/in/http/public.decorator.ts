import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'auth:is-public';

/** Opens a route, or every route of a controller, to requests without an administrator. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
