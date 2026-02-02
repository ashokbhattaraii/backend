import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import {
  CreateOrganizationDto,
  GetOrganizationsByApiKeysDto,
  UpdateOrganizationDto,
  UserRedirectionResponseDto,
} from './dto';

export const ApiCreateOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Create a new organization',
      description: 'Creates organization and assigns creator as ORG_ADMIN.',
    }),
    ApiBody({ type: CreateOrganizationDto }),
    ApiResponse({
      status: 201,
      description: 'Organization created successfully.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid organization data.',
    }),
  );

export const ApiListOrganizations = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List all organizations for current user',
    }),
    ApiResponse({ status: 200, description: 'User organizations.' }),
    ApiResponse({
      status: 404,
      description: 'No organizations found for the user.',
    }),
  );

export const ApiUploadOrgLogo = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Upload organization logo',
      description: 'Uploads a logo image for the specified organization.',
    }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          file: {
            type: 'string',
            format: 'binary',
            description: 'Image file to upload as organization logo.',
          },
        },
      },
    }),
    ApiResponse({
      status: 200,
      description: 'Organization logo uploaded successfully.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid image file upload.',
    }),
  );

export const ApiRemoveOrgLogo = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Remove organization logo',
      description: 'Removes the logo image for the specified organization.',
    }),
    ApiResponse({
      status: 200,
      description: 'Organization logo removed successfully.',
    }),
  );

export const ApiGetOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get organization by ID',
    }),
    ApiResponse({ status: 200, description: 'Organization details.' }),
    ApiResponse({
      status: 404,
      description: 'Organization not found.',
    }),
  );

export const ApiListWorkspaces = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List workspaces in organization',
    }),
    ApiResponse({ status: 200, description: 'Organization workspaces.' }),
  );

export const ApiUpdateOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Update organization details',
    }),
    ApiBody({ type: UpdateOrganizationDto }),
    ApiResponse({ status: 200, description: 'Organization updated successfully.' }),
    ApiResponse({
      status: 400,
      description: 'Invalid organization update data.',
    }),
  );

export const ApiDeleteOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Delete organization',
    }),
    ApiResponse({
      status: 200,
      description: 'Organization deleted successfully.',
    }),
  );

export const ApiGetRedirectionLogic = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get user redirection logic and state',
      description:
        'Determines where to redirect the user based on their organization status, role, and provides organization/workspace data.',
    }),
    ApiResponse({
      status: 200,
      description: 'User redirection information with organization and workspace details.',
      type: UserRedirectionResponseDto,
    }),
  );
export const ApiGetOrganizationsBySector = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get organizations by sector',
      description: 'Returns a list of organizations that belong to the specified sector.',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      required: true,
      example: 'your-api-key-here',
    }),
    ApiResponse({
      status: 200,
      description: 'List of organizations in the specified sector.',
      type: [CreateOrganizationDto],
    }),
  );

export const ApiGetOrganizationsByApiKeys = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get organizations by API keys',
      description:
        'Returns organization details for multiple workspace API keys. Accepts an array of API keys in the request body.',
    }),
    ApiBody({
      type: GetOrganizationsByApiKeysDto,
      description: 'Array of workspace API keys',
    }),
    ApiResponse({
      status: 200,
      description: 'List of organizations for the provided API keys.',
      type: [CreateOrganizationDto],
    }),
    ApiResponse({
      status: 400,
      description: 'API keys array is required or invalid.',
    }),
    ApiResponse({
      status: 404,
      description: 'No valid API keys found.',
    }),
  );

export const ApiClaimOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Claim an organization',
      description: 'Allows a user to claim ownership of an unclaimed organization.',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      required: true,
      example: 'your-api-key-here',
    }),
    ApiResponse({
      status: 200,
      description: 'Organization claimed successfully.',
    }),
    ApiResponse({
      status: 404,
      description: 'Organization not found.',
    }),
  );

export const ApiUnclaimOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Unclaim an organization',
      description: 'Allows the current owner to unclaim ownership of the organization.',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      required: true,
      example: 'your-api-key-here',
    }),
    ApiResponse({
      status: 200,
      description: 'Organization unclaimed successfully.',
    }),
    ApiResponse({
      status: 404,
      description: 'Organization not found.',
    }),
  );
